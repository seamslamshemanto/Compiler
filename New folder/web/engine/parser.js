/* =====================================================================
   Phase 02: Syntax Analysis (Recursive Parser -> AST)
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  function parseAst(tokens, src, lang, lineStarts) {
    const { makeSpan } = window.CompilerPhases.Spans;
    const { makeNode, buildExprNode } = window.CompilerPhases.Ast.createAstFactory(lineStarts);

    const root = {
      id: 'ast-root',
      kind: 'Program',
      label: lang.toUpperCase(),
      span: makeSpan(lineStarts, 0, Math.max(1, src.length), { phase: '02', tokenType: 'Program', label: 'Program Root' }),
      children: []
    };

    const syntaxErrors = [];
    const delimStack = [];
    for (const t of tokens) {
      if (t.lexeme === '{' || t.lexeme === '(' || t.lexeme === '[') {
        delimStack.push(t);
      } else if (t.lexeme === '}' || t.lexeme === ')' || t.lexeme === ']') {
        const expected = t.lexeme === '}' ? '{' : (t.lexeme === ')' ? '(' : '[');
        const top = delimStack[delimStack.length - 1];
        if (!top || top.lexeme !== expected) {
          syntaxErrors.push({
            phase: '02',
            phaseName: 'Syntax',
            severity: 'error',
            message: `Unexpected closing '${t.lexeme}' without matching '${expected}'`,
            span: { ...t.span, phase: '02', tokenType: 'SyntaxError', label: `Unexpected '${t.lexeme}'` }
          });
        } else {
          delimStack.pop();
        }
      }
    }
    for (const open of delimStack) {
      syntaxErrors.push({
        phase: '02',
        phaseName: 'Syntax',
        severity: 'error',
        message: `Unclosed '${open.lexeme}'`,
        span: { ...open.span, phase: '02', tokenType: 'SyntaxError', label: `Unclosed '${open.lexeme}'` }
      });
    }

    const stack = [root];
    const parent = () => stack[stack.length - 1];
    let i = 0;

    while (i < tokens.length) {
      const tok = tokens[i];

      if (tok.type === 'PREPROCESSOR') {
        parent().children.push(makeNode('Preprocessor', tok.lexeme, tok, tok));
        i++;
        continue;
      }

      if (tok.lexeme === 'import' || tok.lexeme === 'package' || tok.lexeme === 'using') {
        const startTok = tok;
        const startLine = tok.span.line;
        const slice = [];
        while (i < tokens.length && tokens[i].lexeme !== ';') {
          if (tokens[i].span.line > startLine && tokens[i].lexeme !== '::') break;
          slice.push(tokens[i]);
          i++;
        }
        const endTok = tokens[i]?.lexeme === ';' ? tokens[i++] : slice[slice.length - 1];
        if (endTok?.lexeme !== ';') {
          syntaxErrors.push({
            phase: '02',
            phaseName: 'Syntax',
            severity: 'error',
            message: `Missing ';' after '${startTok.lexeme}'`,
            span: makeSpan(lineStarts, startTok.span.startOffset, endTok.span.endOffset, { phase: '02', tokenType: 'SyntaxError', label: `Missing ';'` })
          });
        }
        parent().children.push(makeNode('ImportStmt', slice.map((t) => t.lexeme).join(' '), startTok, endTok));
        continue;
      }

      if (tok.lexeme === '{') {
        const kids = parent().children;
        const last = kids[kids.length - 1];
        if (last && last._expectsBlock) {
          stack.push(last);
        } else {
          const blk = makeNode('Block', '{ ... }', tok, tok);
          parent().children.push(blk);
          stack.push(blk);
        }
        i++;
        continue;
      }

      if (tok.lexeme === '}') {
        const closed = stack.length > 1 ? stack.pop() : null;
        if (closed && closed.span) {
          closed.span = makeSpan(lineStarts, closed.span.startOffset, tok.span.endOffset, {
            phase: '02',
            tokenType: closed.kind,
            label: `${closed.kind}: ${closed.label}`
          });
        }
        i++;
        continue;
      }

      if (tok.lexeme === ';') {
        i++;
        continue;
      }

      if (['if', 'else', 'for', 'while', 'switch', 'return'].includes(tok.lexeme)) {
        const startTok = tok;
        let depth = 0;
        let j = i + 1;
        const slice = [];
        while (j < tokens.length) {
          const t = tokens[j];
          if (t.lexeme === '(') depth++;
          if (t.lexeme === ')') depth--;
          if (depth <= 0 && (t.lexeme === '{' || t.lexeme === ';')) break;
          if (tok.lexeme === 'return' && t.span.line > tok.span.line) break;
          slice.push(t);
          j++;
        }
        const semiTok = tokens[j]?.lexeme === ';' ? tokens[j] : null;
        const lastTok = semiTok || slice[slice.length - 1] || startTok;
        if (tok.lexeme === 'return' && !semiTok) {
          syntaxErrors.push({
            phase: '02',
            phaseName: 'Syntax',
            severity: 'error',
            message: `Expected ';' after return statement`,
            span: makeSpan(lineStarts, lastTok.span.startOffset, lastTok.span.endOffset, { phase: '02', tokenType: 'SyntaxError', label: `Missing ';'` })
          });
        }
        const exprChildren = slice.length && tok.lexeme === 'return' ? [buildExprNode(slice)].filter(Boolean) : [];
        const kind = tok.lexeme === 'return' ? 'ReturnStmt' : `ControlFlow(${tok.lexeme})`;
        const node = makeNode(kind, slice.map((t) => t.lexeme).join(' ') || tok.lexeme, startTok, lastTok, exprChildren, {
          _expectsBlock: tok.lexeme !== 'return' && tokens[j]?.lexeme === '{'
        });
        parent().children.push(node);
        i = semiTok ? j + 1 : j;
        continue;
      }

      const startTok = tok;
      const slice = [];
      let depth = 0;
      let sawBrace = false;
      let j = i;
      while (j < tokens.length) {
        const t = tokens[j];
        if (t.lexeme === '(') depth++;
        if (t.lexeme === ')') depth--;
        if (depth <= 0 && t.lexeme === '{') {
          sawBrace = true;
          break;
        }
        if (depth <= 0 && (t.lexeme === ';' || t.lexeme === '}')) {
          break;
        }
        slice.push(t);
        j++;
      }

      const semiTok = tokens[j]?.lexeme === ';' ? tokens[j] : null;
      const lastTok = semiTok || slice[slice.length - 1] || startTok;
      const joined = slice.map((t) => t.lexeme).join(' ');

      let kind = 'ExprStmt';
      let children = [];
      if (/\b(class|struct|interface|record)\b/.test(joined)) {
        kind = 'TypeDecl';
      } else if (sawBrace && joined.includes('(')) {
        kind = 'FunctionDecl';
      } else if (slice.length >= 2 && (slice[0].type === 'TYPE' || ['const', 'static', 'unsigned', 'long', 'auto', 'var'].includes(slice[0].lexeme))) {
        kind = 'VarDecl';
        const eqIdx = slice.findIndex((t) => t.lexeme === '=');
        if (eqIdx > 0 && eqIdx < slice.length - 1) {
          const rhsNode = buildExprNode(slice.slice(eqIdx + 1));
          if (rhsNode) children.push(rhsNode);
        }
      } else {
        const exprNode = buildExprNode(slice);
        if (exprNode) {
          kind = exprNode.kind;
          children = exprNode.children;
        }
      }

      parent().children.push(makeNode(kind, joined, startTok, lastTok, children, {
        _expectsBlock: sawBrace,
        _tokens: slice
      }));
      i = semiTok ? j + 1 : j;
    }

    return { ast: root, errors: syntaxErrors };
  }

  window.CompilerPhases.Parser = { parseAst };
})();
