#include "opt.h"
#include <ctype.h>
#include <stdlib.h>
#include <string.h>

static int parse_int_strict(const char *s, long long *out) {
    if (!s || !*s) return 0;
    char *end = NULL;
    long long v = strtoll(s, &end, 10);
    if (end == s || *end != '\0') return 0;
    *out = v;
    return 1;
}

static void push_opt(OptList *out, const char *text, const char *pass, SourceSpan sp,
                     const SourceSpan *extras, size_t extra_count) {
    if (out->count >= out->capacity) {
        out->capacity = out->capacity == 0 ? 64 : out->capacity * 2;
        out->items = (OptInstr *)realloc(out->items, out->capacity * sizeof(OptInstr));
    }
    OptInstr *it = &out->items[out->count];
    memset(it, 0, sizeof(*it));
    snprintf(it->id, sizeof(it->id), "opt-%zu", out->count);
    it->line_no = (int)out->count + 1;
    snprintf(it->text, sizeof(it->text), "%s", text);
    if (pass) snprintf(it->pass, sizeof(it->pass), "%s", pass);
    it->span = sp;
    snprintf(it->span.phase, sizeof(it->span.phase), "05");
    it->extra_count = extra_count > 4 ? 4 : extra_count;
    for (size_t i = 0; i < it->extra_count; i++) it->extra_spans[i] = extras[i];
    out->count++;
}

void opt_run(const TacList *tac, const char *opt_level, OptList *out) {
    out->items = NULL;
    out->count = 0;
    out->capacity = 0;

    int is_zero = opt_level && strcmp(opt_level, "-O0") == 0;
    struct { char name[64]; char val[64]; SourceSpan sp; } const_map[64];
    size_t const_count = 0;

    for (size_t i = 0; i < tac->count; i++) {
        const TacInstr *ins = &tac->items[i];
        if (is_zero) {
            push_opt(out, ins->text, NULL, ins->span, ins->origin_spans, ins->origin_count);
            continue;
        }

        long long a = 0, b = 0;
        if (ins->op[0] && parse_int_strict(ins->left_arg, &a) && parse_int_strict(ins->right_arg, &b)) {
            long long res = 0;
            int valid = 1;
            if (strcmp(ins->op, "+") == 0) res = a + b;
            else if (strcmp(ins->op, "-") == 0) res = a - b;
            else if (strcmp(ins->op, "*") == 0) res = a * b;
            else if (strcmp(ins->op, "/") == 0 && b != 0) res = a / b;
            else valid = 0;

            if (valid) {
                if (const_count < 64) {
                    snprintf(const_map[const_count].name, 64, "%s", ins->lhs);
                    snprintf(const_map[const_count].val, 64, "%lld", res);
                    const_map[const_count].sp = ins->span;
                    const_count++;
                }
                char text[256];
                snprintf(text, sizeof(text), "  %s = %lld    ; folded (%lld %s %lld)", ins->lhs, res, a, ins->op, b);
                push_opt(out, text, "Constant Folding", ins->span, ins->origin_spans, ins->origin_count);
                continue;
            }
        }

        if (ins->is_assign) {
            int found = 0;
            for (size_t c = 0; c < const_count; c++) {
                if (strcmp(const_map[c].name, ins->rhs_ref) == 0) {
                    char text[256];
                    snprintf(text, sizeof(text), "  %s = %s    ; copy-propagated %s",
                             ins->lhs, const_map[c].val, ins->rhs_ref);
                    push_opt(out, text, "Copy Propagation", ins->span, &const_map[c].sp, 1);
                    found = 1;
                    break;
                }
            }
            if (found) continue;
        }

        push_opt(out, ins->text, NULL, ins->span, ins->origin_spans, ins->origin_count);
    }
}

void opt_print_json(FILE *out, const OptList *list) {
    fputc('[', out);
    for (size_t i = 0; i < list->count; i++) {
        const OptInstr *it = &list->items[i];
        if (i > 0) fputc(',', out);
        fputs("{\"id\":", out);
        json_print_escaped(out, it->id);
        fprintf(out, ",\"lineNo\":%d,\"text\":", it->line_no);
        json_print_escaped(out, it->text);
        if (it->pass[0]) {
            fputs(",\"pass\":", out);
            json_print_escaped(out, it->pass);
        }
        fputs(",\"span\":", out);
        print_span_json(out, &it->span);
        fputs(",\"extraSpans\":[", out);
        for (size_t j = 0; j < it->extra_count; j++) {
            if (j > 0) fputc(',', out);
            print_span_json(out, &it->extra_spans[j]);
        }
        fputs("]}", out);
    }
    fputc(']', out);
}

void opt_free(OptList *list) {
    free(list->items);
    list->items = NULL;
    list->count = 0;
    list->capacity = 0;
}
