#include "spans.h"
#include <stdlib.h>
#include <string.h>

static const char *KEYWORDS[] = {
    "auto", "break", "case", "catch", "class", "const", "constexpr", "continue",
    "default", "delete", "do", "else", "enum", "explicit", "export", "extends",
    "false", "final", "finally", "for", "friend", "goto", "if", "implements",
    "import", "inline", "instanceof", "interface", "mutable", "namespace", "new",
    "noexcept", "null", "nullptr", "operator", "override", "package", "private",
    "protected", "public", "record", "register", "return", "sealed", "sizeof",
    "static", "static_cast", "struct", "super", "switch", "template", "this",
    "throw", "throws", "true", "try", "typedef", "typename", "union", "using",
    "virtual", "volatile", "while", "yield", "permits", NULL
};

static const char *TYPES[] = {
    "bool", "boolean", "byte", "char", "char16_t", "char32_t", "double", "float",
    "int", "int16_t", "int32_t", "int64_t", "int8_t", "long", "short", "signed",
    "size_t", "uint16_t", "uint32_t", "uint64_t", "uint8_t", "unsigned", "void",
    "wchar_t", "var", "String", "Scanner", "System", "Math", "Arrays", "List",
    "ArrayList", "Map", "HashMap", "Set", "HashSet", "Integer", "Long", "Double",
    "std", "vector", "string", "printf", "scanf", "malloc", "calloc", "free", NULL
};

int is_c_keyword(const char *word) {
    for (size_t i = 0; KEYWORDS[i]; i++) {
        if (strcmp(word, KEYWORDS[i]) == 0) return 1;
    }
    return 0;
}

int is_c_type(const char *word) {
    for (size_t i = 0; TYPES[i]; i++) {
        if (strcmp(word, TYPES[i]) == 0) return 1;
    }
    return 0;
}

LineMap compute_line_map(const char *src, size_t len) {
    LineMap map;
    size_t cap = 64;
    map.starts = (int *)malloc(cap * sizeof(int));
    map.line_count = 0;
    map.starts[map.line_count++] = 0;
    for (size_t i = 0; i < len; i++) {
        if (src[i] == '\n') {
            if (map.line_count >= cap) {
                cap *= 2;
                map.starts = (int *)realloc(map.starts, cap * sizeof(int));
            }
            map.starts[map.line_count++] = (int)(i + 1);
        }
    }
    return map;
}

void free_line_map(LineMap *map) {
    free(map->starts);
    map->starts = NULL;
    map->line_count = 0;
}

void offset_to_line_col(const LineMap *map, int offset, int *out_line, int *out_col) {
    int lo = 0;
    int hi = (int)map->line_count - 1;
    while (lo <= hi) {
        int mid = (lo + hi) >> 1;
        if (map->starts[mid] <= offset) lo = mid + 1;
        else hi = mid - 1;
    }
    int line_idx = hi < 0 ? 0 : hi;
    *out_line = line_idx + 1;
    *out_col = (offset - map->starts[line_idx]) + 1;
}

SourceSpan make_span(const LineMap *map, int start_offset, int end_offset,
                     const char *phase, const char *token_type, const char *label) {
    SourceSpan sp;
    int end_probe = end_offset > start_offset ? end_offset - 1 : start_offset;
    int end_line = 1;
    int end_col = 1;
    sp.start_offset = start_offset;
    sp.end_offset = end_offset;
    offset_to_line_col(map, start_offset, &sp.line, &sp.start_col);
    offset_to_line_col(map, end_probe, &end_line, &end_col);
    sp.end_col = end_col + 1;
    snprintf(sp.phase, sizeof(sp.phase), "%s", phase ? phase : "01");
    snprintf(sp.token_type, sizeof(sp.token_type), "%s", token_type ? token_type : "");
    snprintf(sp.label, sizeof(sp.label), "%s", label ? label : "");
    return sp;
}

void token_list_init(TokenList *list) {
    list->items = NULL;
    list->count = 0;
    list->capacity = 0;
}

void token_list_push(TokenList *list, const char *type, const char *lexeme, SourceSpan span) {
    if (list->count >= list->capacity) {
        list->capacity = list->capacity == 0 ? 64 : list->capacity * 2;
        list->items = (Token *)realloc(list->items, list->capacity * sizeof(Token));
    }
    Token *t = &list->items[list->count];
    snprintf(t->id, sizeof(t->id), "tok-%zu", list->count);
    snprintf(t->type, sizeof(t->type), "%s", type);
    size_t len = strlen(lexeme);
    t->lexeme = (char *)malloc(len + 1);
    memcpy(t->lexeme, lexeme, len + 1);
    t->span = span;
    list->count++;
}

void token_list_free(TokenList *list) {
    for (size_t i = 0; i < list->count; i++) {
        free(list->items[i].lexeme);
    }
    free(list->items);
    list->items = NULL;
    list->count = 0;
    list->capacity = 0;
}

void json_print_escaped(FILE *out, const char *s) {
    fputc('"', out);
    for (const unsigned char *p = (const unsigned char *)s; p && *p; p++) {
        switch (*p) {
            case '"':  fputs("\\\"", out); break;
            case '\\': fputs("\\\\", out); break;
            case '\n': fputs("\\n", out); break;
            case '\r': fputs("\\r", out); break;
            case '\t': fputs("\\t", out); break;
            default:
                if (*p < 0x20) fprintf(out, "\\u%04x", *p);
                else fputc(*p, out);
        }
    }
    fputc('"', out);
}

void print_span_json(FILE *out, const SourceSpan *sp) {
    fprintf(out, "{\"startOffset\":%d,\"endOffset\":%d,\"line\":%d,\"startCol\":%d,\"endCol\":%d,\"phase\":",
            sp->start_offset, sp->end_offset, sp->line, sp->start_col, sp->end_col);
    json_print_escaped(out, sp->phase);
    fputs(",\"tokenType\":", out);
    json_print_escaped(out, sp->token_type);
    fputs(",\"label\":", out);
    json_print_escaped(out, sp->label);
    fputc('}', out);
}
