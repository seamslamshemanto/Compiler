%{
/* =====================================================================
 * Phase 02: Syntax Analysis — Bison Grammar Specification (parser.y)
 * Builds span-preserving AST nodes for C / C++ / Java declarations,
 * control flow, and expressions.
 * ===================================================================== */
#include <stdio.h>
#include <stdlib.h>
#include "spans.h"
#include "ast.h"

extern int yylex(void);
void yyerror(const char *msg);
extern AstNode *g_ast_root;
extern LineMap g_line_map;
%}

%locations

%union {
    char *str;
    AstNode *node;
}

%token <str> IDENTIFIER TYPE KEYWORD INTEGER_LITERAL FLOAT_LITERAL STRING_LITERAL CHAR_LITERAL
%token <str> PREPROCESSOR OPERATOR
%token KW_IF KW_ELSE KW_FOR KW_WHILE KW_RETURN KW_CLASS KW_STRUCT

%type <node> program unit decl func_decl var_decl stmt block expr

%left '+' '-'
%left '*' '/' '%'
%right '='

%%

program
    : /* empty */                   { g_ast_root = ast_create_node("Program", "C", make_span(&g_line_map, 0, 1, "02", "Program", "Program Root")); }
    | program unit                  { ast_add_child(g_ast_root, $2); }
    ;

unit
    : PREPROCESSOR                  {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @1.last_column, "02", "Preprocessor", $1);
        $$ = ast_create_node("Preprocessor", $1, sp);
      }
    | decl                          { $$ = $1; }
    ;

decl
    : func_decl                     { $$ = $1; }
    | var_decl                      { $$ = $1; }
    ;

func_decl
    : TYPE IDENTIFIER '(' ')' block {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @5.last_column, "02", "FunctionDecl", $2);
        $$ = ast_create_node("FunctionDecl", $2, sp);
        ast_add_child($$, $5);
      }
    ;

var_decl
    : TYPE IDENTIFIER '=' expr ';'  {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @5.last_column, "02", "VarDecl", $2);
        $$ = ast_create_node("VarDecl", $2, sp);
        ast_add_child($$, $4);
      }
    | TYPE IDENTIFIER ';'           {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @3.last_column, "02", "VarDecl", $2);
        $$ = ast_create_node("VarDecl", $2, sp);
      }
    ;

block
    : '{' '}'                       {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @2.last_column, "02", "Block", "{ }");
        $$ = ast_create_node("Block", "{ }", sp);
      }
    | '{' stmt '}'                  {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @3.last_column, "02", "Block", "{ ... }");
        $$ = ast_create_node("Block", "{ ... }", sp);
        ast_add_child($$, $2);
      }
    ;

stmt
    : var_decl                      { $$ = $1; }
    | KW_RETURN expr ';'            {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @3.last_column, "02", "ReturnStmt", "return");
        $$ = ast_create_node("ReturnStmt", "return", sp);
        ast_add_child($$, $2);
      }
    | expr ';'                      { $$ = $1; }
    ;

expr
    : expr '+' expr                 {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @3.last_column, "02", "BinaryExpr", "+");
        $$ = ast_create_node("BinaryExpr", "+", sp);
        ast_add_child($$, $1);
        ast_add_child($$, $3);
      }
    | expr '*' expr                 {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @3.last_column, "02", "BinaryExpr", "*");
        $$ = ast_create_node("BinaryExpr", "*", sp);
        ast_add_child($$, $1);
        ast_add_child($$, $3);
      }
    | INTEGER_LITERAL               {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @1.last_column, "02", "Literal", $1);
        $$ = ast_create_node("Literal", $1, sp);
      }
    | IDENTIFIER                    {
        SourceSpan sp = make_span(&g_line_map, @1.first_column, @1.last_column, "02", "Identifier", $1);
        $$ = ast_create_node("Identifier", $1, sp);
      }
    ;

%%

void yyerror(const char *msg) {
    fprintf(stderr, "Syntax Error: %s\n", msg);
}
