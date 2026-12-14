#include "codegen.h"
#include <stdlib.h>
#include <string.h>

static void push_tgt(TargetList *list, const char *text, SourceSpan sp) {
    if (list->count >= list->capacity) {
        list->capacity = list->capacity == 0 ? 64 : list->capacity * 2;
        list->items = (TargetInstr *)realloc(list->items, list->capacity * sizeof(TargetInstr));
    }
    TargetInstr *it = &list->items[list->count];
    snprintf(it->id, sizeof(it->id), "tgt-%zu", list->count);
    it->line_no = (int)list->count + 1;
    snprintf(it->text, sizeof(it->text), "%s", text);
    it->span = sp;
    snprintf(it->span.phase, sizeof(it->span.phase), "06");
    snprintf(it->span.token_type, sizeof(it->span.token_type), "Target");
    list->count++;
}

void codegen_emit(const OptList *opt, TargetList *out) {
    out->items = NULL;
    out->count = 0;
    out->capacity = 0;

    for (size_t i = 0; i < opt->count; i++) {
        const OptInstr *ins = &opt->items[i];
        const char *t = ins->text;
        while (*t == ' ') t++;

        char asm_line[256];
        if (strncmp(t, "FUNC_BEGIN ", 11) == 0) {
            snprintf(asm_line, sizeof(asm_line), "%.240s:", t + 11);
            push_tgt(out, asm_line, ins->span);
        } else if (strcmp(t, "FUNC_END") == 0) {
            push_tgt(out, "  ret", ins->span);
        } else if (strncmp(t, "return ", 7) == 0) {
            snprintf(asm_line, sizeof(asm_line), "  mov eax, %.240s", t + 7);
            push_tgt(out, asm_line, ins->span);
            push_tgt(out, "  ret", ins->span);
        } else {
            snprintf(asm_line, sizeof(asm_line), "  ; %.240s", t);
            push_tgt(out, asm_line, ins->span);
        }
    }
}

void codegen_print_json(FILE *out, const TargetList *list) {
    fputc('[', out);
    for (size_t i = 0; i < list->count; i++) {
        const TargetInstr *it = &list->items[i];
        if (i > 0) fputc(',', out);
        fputs("{\"id\":", out);
        json_print_escaped(out, it->id);
        fprintf(out, ",\"lineNo\":%d,\"text\":", it->line_no);
        json_print_escaped(out, it->text);
        fputs(",\"span\":", out);
        print_span_json(out, &it->span);
        fputc('}', out);
    }
    fputc(']', out);
}

void codegen_free(TargetList *list) {
    free(list->items);
    list->items = NULL;
    list->count = 0;
    list->capacity = 0;
}
