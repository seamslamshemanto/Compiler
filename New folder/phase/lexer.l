%{
/* =====================================================================
 * Phase 01: Lexical Analysis — Flex Specification (lexer.l)
 * Tracks exact character offsets [startOffset, endOffset) for every token.
 * ===================================================================== */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "spans.h"

static int g_offset = 0;
extern LineMap g_line_map;
extern TokenList g_tokens;

#define YY_USER_ACTION \
    yylloc->first_line = yylineno; \
    int tok_start = g_offset; \
    int tok_end = g_offset + yyleng; \
    g_offset = tok_end;

static void emit_tok(const char *type, const char *text, int start_off, int end_off) {
    char label[160];
    snprintf(label, sizeof(label), "%s \"%s\"", type, text);
    SourceSpan sp = make_span(&g_line_map, start_off, end_off, "01", type, label);
    token_list_push(&g_tokens, type, text, sp);
}
%}

%option noyywrap yylineno bison-locations

DIGIT       [0-9]
ID_START    [A-Za-z_$]
ID_CONT     [A-Za-z0-9_$]
WS          [ \t\r\n]+

%%

{WS}                        { /* whitespace advances g_offset via YY_USER_ACTION */ }
"//".*                      { /* skip single-line comment */ }
"/*"([^*]|\*+[^*/])*\*+"/"  { /* skip multi-line comment */ }

^"#".*                      { emit_tok("PREPROCESSOR", yytext, tok_start, tok_end); }
\"([^\\\"]|\\.)*\"          { emit_tok("STRING_LITERAL", yytext, tok_start, tok_end); }
\'([^\\\']|\\.)*\'          { emit_tok("CHAR_LITERAL", yytext, tok_start, tok_end); }

{DIGIT}+\.{DIGIT}+([eE][+-]?{DIGIT}+)?[fFlL]? {
    emit_tok("FLOAT_LITERAL", yytext, tok_start, tok_end);
}
{DIGIT}+[uUlL]*             { emit_tok("INTEGER_LITERAL", yytext, tok_start, tok_end); }

{ID_START}{ID_CONT}*        {
    if (is_c_keyword(yytext))      emit_tok("KEYWORD", yytext, tok_start, tok_end);
    else if (is_c_type(yytext))    emit_tok("TYPE", yytext, tok_start, tok_end);
    else                           emit_tok("IDENTIFIER", yytext, tok_start, tok_end);
}

"=="|"!="|"<="|">="|"&&"|"||"|"++"|"--"|"+="|"-="|"*="|"/="|"<<"|">>"|"->"|"::" {
    emit_tok("OPERATOR", yytext, tok_start, tok_end);
}
[+\-*/%=<>!&|^~?:]          { emit_tok("OPERATOR", yytext, tok_start, tok_end); }
[(){}\[\];,.]               { emit_tok("PUNCTUATION", yytext, tok_start, tok_end); }
.                           { emit_tok("ILLEGAL", yytext, tok_start, tok_end); }

%%
