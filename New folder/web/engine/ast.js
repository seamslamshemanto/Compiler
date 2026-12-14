/* =====================================================================
   Abstract Syntax Tree (AST) Node & Expression Tree Builder
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  function createAstFactory(lineStarts) {
    const { makeSpan } = window.CompilerPhases.Spans;
    let nodeCounter = 0;

    function makeNode(kind, label, firstTok, lastTok, children = [], extra = {}) {
      const sOff = firstTok ? firstTok.span.startOffset : 0;
      const eOff = lastTok ? lastTok.span.endOffset : sOff;
      return {
        id: `ast-${nodeCounter++}`,
        kind,
        label,
        span: makeSpan(lineStarts, sOff, eOff, {
          phase: '02',
          tokenType: kind,
          label: `${kind}: ${label}`
        }),
        children,
        ...extra
      };
    }

    function buildExprNode(slice) {
      if (!slice.length) return null;
      if (slice.length === 1) {
        const t = slice[0];
        const kind = t.type.includes('LITERAL') ? 'Literal' : (t.type === 'IDENTIFIER' ? 'Identifier' : 'ExprToken');
        return makeNode(kind, t.lexeme, t, t);
      }

      let depth = 0;
      for (let idx = 0; idx < slice.length; idx++) {
        const lx = slice[idx].lexeme;
        if (lx === '(' || lx === '[') depth++;
        else if (lx === ')' || lx === ']') depth--;
        else if (depth === 0 && ['=', '+=', '-=', '*=', '/='].includes(lx) && idx > 0 && idx < slice.length - 1) {
          const left = buildExprNode(slice.slice(0, idx));
          const right = buildExprNode(slice.slice(idx + 1));
          return makeNode('AssignExpr', lx, slice[0], slice[slice.length - 1], [left, right].filter(Boolean));
        }
      }

      const precGroups = [
        ['||', '&&'],
        ['==', '!=', '<', '>', '<=', '>='],
        ['+', '-', '<<', '>>'],
        ['*', '/', '%']
      ];
      for (const ops of precGroups) {
        depth = 0;
        for (let idx = slice.length - 1; idx >= 0; idx--) {
          const lx = slice[idx].lexeme;
          if (lx === ')' || lx === ']') depth++;
          else if (lx === '(' || lx === '[') depth--;
          else if (depth === 0 && ops.includes(lx) && idx > 0 && idx < slice.length - 1) {
            const left = buildExprNode(slice.slice(0, idx));
            const right = buildExprNode(slice.slice(idx + 1));
            return makeNode('BinaryExpr', lx, slice[0], slice[slice.length - 1], [left, right].filter(Boolean), {
              op: lx,
              leftText: slice.slice(0, idx).map((x) => x.lexeme).join(' '),
              rightText: slice.slice(idx + 1).map((x) => x.lexeme).join(' ')
            });
          }
        }
      }

      const openIdx = slice.findIndex((t) => t.lexeme === '(');
      if (openIdx > 0 && slice[slice.length - 1].lexeme === ')') {
        const fnName = slice.slice(0, openIdx).map((t) => t.lexeme).join('');
        const argSlice = slice.slice(openIdx + 1, -1);
        const args = [];
        let cur = [];
        let d = 0;
        for (const t of argSlice) {
          if (t.lexeme === '(' || t.lexeme === '[') d++;
          else if (t.lexeme === ')' || t.lexeme === ']') d--;
          if (d === 0 && t.lexeme === ',') {
            if (cur.length) args.push(buildExprNode(cur));
            cur = [];
          } else {
            cur.push(t);
          }
        }
        if (cur.length) args.push(buildExprNode(cur));
        return makeNode('CallExpr', `${fnName}(...)`, slice[0], slice[slice.length - 1], args.filter(Boolean));
      }

      return makeNode('Expr', slice.map((t) => t.lexeme).join(' '), slice[0], slice[slice.length - 1]);
    }

    return { makeNode, buildExprNode };
  }

  window.CompilerPhases.Ast = { createAstFactory };
})();
