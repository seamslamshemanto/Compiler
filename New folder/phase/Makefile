CC = gcc
CFLAGS = -std=c17 -O2 -Wall -Wextra -I.

SRCS = spans.c ast.c symtab.c semantic.c tac.c opt.c codegen.c main.c
OUT = phases_cli.exe

all: $(OUT)

$(OUT): $(SRCS)
	$(CC) $(CFLAGS) $(SRCS) -o $(OUT)

flex-bison: lexer.l parser.y
	flex -o lex.yy.c lexer.l
	bison -d -o parser.tab.c parser.y
	$(CC) $(CFLAGS) -DUSE_FLEX_BISON spans.c ast.c symtab.c semantic.c tac.c opt.c codegen.c lex.yy.c parser.tab.c main.c -o $(OUT)

clean:
	rm -f $(OUT) lex.yy.c parser.tab.c parser.tab.h
