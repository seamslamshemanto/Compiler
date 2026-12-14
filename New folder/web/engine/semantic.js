/* =====================================================================
   Phase 03: Semantic Analysis (Type Checking, Conversions & Diagnostics)
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  function analyzeSemantics(ast, tokens, backendDiags, src, lineStarts) {
    const { spanFromLine } = window.CompilerPhases.Spans;
    const symTable = window.CompilerPhases.SymbolTable.createSymbolTable();
    const semanticItems = [];
    const errors = [];

    const recordBinding = (name, kind, dataType, scope, span) => {
      symTable.addBinding(name, kind, dataType, scope, span);
      semanticItems.push({
        id: `sem-${semanticItems.length}`,
        category: 'ScopeBinding',
        summary: `Declare ${kind.toLowerCase()} ${name} : ${dataType}`,
        badge: dataType,
        span: { ...span, phase: '03', tokenType: 'ScopeBinding', label: `Binding "${name}" (${dataType})` }
      });
    };

    const walk = (node, scope) => {
      if (node.kind === 'TypeDecl') {
        const m = node.label.match(/\b(?:class|struct|interface|record)\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
        if (m) {
          recordBinding(m[1], 'Type', node.label.split(/\s+/)[0], scope, node.span);
          scope = m[1];
        }
      } else if (node.kind === 'FunctionDecl') {
        const m = node.label.match(/([A-Za-z_$][A-Za-z0-9_$]*)\s*\(([^)]*)\)/);
        if (m) {
          const retType = node.label.slice(0, node.label.indexOf(m[1])).trim() || 'void';
          recordBinding(m[1], 'Function', retType, scope, node.span);
          scope = `${m[1]}()`;
        }
      } else if (node.kind === 'VarDecl') {
        const toks = node._tokens || [];
        const eqIdx = toks.findIndex((t) => t.lexeme === '=');
        const lhsToks = eqIdx === -1 ? toks : toks.slice(0, eqIdx);
        const typeStr = lhsToks.slice(0, -1).map((t) => t.lexeme).join(' ') || 'auto';
        const nameTok = lhsToks[lhsToks.length - 1];
        if (nameTok && nameTok.type === 'IDENTIFIER') {
          recordBinding(nameTok.lexeme, 'Variable', typeStr, scope, nameTok.span);
          if (/\b(double|float)\b/.test(typeStr) && eqIdx !== -1) {
            const rhsToks = toks.slice(eqIdx + 1);
            const intTok = rhsToks.find((t) => t.type === 'INTEGER_LITERAL');
            if (intTok) {
              semanticItems.push({
                id: `sem-${semanticItems.length}`,
                category: 'TypeConversion',
                summary: `Implicit inttofloat(${intTok.lexeme}) → ${typeStr}`,
                badge: 'int → float',
                span: { ...intTok.span, phase: '03', tokenType: 'inttofloat', label: `Implicit inttofloat(${intTok.lexeme})` },
                declSpan: nameTok.span
              });
            }
          }
        }
      } else if (node.kind === 'BinaryExpr') {
        semanticItems.push({
          id: `sem-${semanticItems.length}`,
          category: 'TypeCheck',
          summary: `Type-check (${node.leftText} ${node.op} ${node.rightText})`,
          badge: 'op-check',
          span: { ...node.span, phase: '03', tokenType: 'TypeCheck', label: `TypeCheck "${node.op}"` }
        });
      } else if (node.kind === 'Identifier') {
        const decl = symTable.lookup(node.label);
        if (decl && decl.span.startOffset !== node.span.startOffset) {
          semanticItems.push({
            id: `sem-${semanticItems.length}`,
            category: 'SymbolUse',
            summary: `Resolve "${node.label}" → declared at L${decl.line}`,
            badge: decl.dataType,
            span: { ...node.span, phase: '03', tokenType: 'SymbolRef', label: `Use "${node.label}" (decl L${decl.line})` },
            declSpan: decl.span
          });
        }
      }

      for (const ch of node.children || []) walk(ch, scope);
    };

    walk(ast, 'global');

    for (const d of backendDiags || []) {
      const m = (d.message || '').toLowerCase();
      const phase = /unterminated|stray|missing terminating|illegal character/.test(m)
        ? '01'
        : (/expected|before|syntax|parse|unclosed|unmatched|illegal start/.test(m) ? '02' : '03');
      const sp = spanFromLine(src, lineStarts, d.line || 1, d.column || 1, {
        phase,
        tokenType: d.severity || 'error',
        label: `${d.severity || 'error'}: ${d.message}`
      });
      errors.push({
        phase,
        phaseName: phase === '01' ? 'Lexical' : (phase === '02' ? 'Syntax' : 'Semantic'),
        severity: d.severity || 'error',
        message: d.message,
        span: sp
      });
    }

    return { symbols: symTable.entries(), items: semanticItems, errors };
  }

  window.CompilerPhases.Semantic = { analyzeSemantics };
})();
