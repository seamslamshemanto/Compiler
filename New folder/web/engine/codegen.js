/* =====================================================================
   Back-End Phases 04–06: ICG (TAC), Code Optimization & Target Code Gen
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  // -------------------------------------------------------------------
  // Phase 04: Intermediate Code Generation (TAC)
  // -------------------------------------------------------------------
  function generateIR(ast, artifacts, src, lineStarts) {
    const { makeSpan, spanFromLine } = window.CompilerPhases.Spans;
    const instructions = [];
    let tIdx = 0;
    let lIdx = 0;

    const emit = (text, span, meta = {}) => {
      instructions.push({
        id: `ir-${instructions.length}`,
        lineNo: instructions.length + 1,
        text,
        span: { ...span, phase: '04', tokenType: 'TAC', label: `IR: ${text.trim()}` },
        ...meta
      });
    };

    const lowerExpr = (node) => {
      if (!node) return null;
      if (node.kind === 'Literal' || node.kind === 'Identifier') {
        return { ref: node.label, span: node.span };
      }
      if (node.kind === 'BinaryExpr' && node.children.length >= 2) {
        const l = lowerExpr(node.children[0]);
        const r = lowerExpr(node.children[1]);
        const tmp = `t${tIdx++}`;
        emit(`  ${tmp} = ${l.ref} ${node.op} ${r.ref}`, node.span, {
          op: node.op,
          lhs: tmp,
          leftArg: l.ref,
          rightArg: r.ref,
          originSpans: [l.span, r.span]
        });
        return { ref: tmp, span: node.span };
      }
      if (node.kind === 'CallExpr') {
        const argRefs = (node.children || []).map(lowerExpr).filter(Boolean);
        for (const a of argRefs) emit(`  param ${a.ref}`, a.span);
        const tmp = `t${tIdx++}`;
        const fnName = node.label.replace(/\(\.\.\.\)$/, '');
        emit(`  ${tmp} = call ${fnName}, ${argRefs.length}`, node.span);
        return { ref: tmp, span: node.span };
      }
      const tmp = `t${tIdx++}`;
      emit(`  ${tmp} = ${node.label}`, node.span);
      return { ref: tmp, span: node.span };
    };

    const visit = (node) => {
      if (node.kind === 'FunctionDecl') {
        emit(`FUNC_BEGIN ${node.label}`, node.span);
        (node.children || []).forEach(visit);
        emit(`FUNC_END`, node.span);
        return;
      }
      if (node.kind === 'VarDecl') {
        const toks = node._tokens || [];
        const eqIdx = toks.findIndex((t) => t.lexeme === '=');
        if (eqIdx > 0 && node.children.length > 0) {
          const varName = toks[eqIdx - 1]?.lexeme || 'var';
          const rhs = lowerExpr(node.children[0]);
          if (rhs) {
            emit(`  ${varName} = ${rhs.ref}`, node.span, {
              isAssign: true,
              lhs: varName,
              rhsRef: rhs.ref,
              originSpans: [node.span]
            });
          }
        } else {
          emit(`  ALLOC ${node.label}`, node.span);
        }
        return;
      }
      if (node.kind === 'AssignExpr' && node.children.length >= 2) {
        const rhs = lowerExpr(node.children[1]);
        if (rhs) emit(`  ${node.children[0].label} = ${rhs.ref}`, node.span);
        return;
      }
      if (node.kind === 'ControlFlow(if)') {
        const lbl = `L${lIdx++}`;
        emit(`  ifFalse (${node.label}) goto ${lbl}`, node.span);
        (node.children || []).forEach(visit);
        emit(`${lbl}:`, node.span);
        return;
      }
      if (node.kind === 'ControlFlow(for)' || node.kind === 'ControlFlow(while)') {
        const lStart = `L${lIdx++}`;
        const lEnd = `L${lIdx++}`;
        emit(`${lStart}:`, node.span);
        emit(`  ifFalse (${node.label || 'cond'}) goto ${lEnd}`, node.span);
        (node.children || []).forEach(visit);
        emit(`  goto ${lStart}`, node.span);
        emit(`${lEnd}:`, node.span);
        return;
      }
      if (node.kind === 'ReturnStmt') {
        const r = node.children[0] ? lowerExpr(node.children[0]) : null;
        emit(`  return ${r ? r.ref : node.label}`, node.span);
        return;
      }
      if (node.kind === 'CallExpr') {
        lowerExpr(node);
        return;
      }
      (node.children || []).forEach(visit);
    };

    visit(ast);

    const gimpleLines = [];
    if (artifacts?.intermediateIr) {
      const rawLines = artifacts.intermediateIr.split('\n');
      for (const line of rawLines) {
        if (!line.trim()) continue;
        let matchedSpan = spanFromLine(src, lineStarts, 1, 1, { phase: '04', tokenType: 'GIMPLE', label: line.trim() });
        const idMatch = line.match(/\b([A-Za-z_][A-Za-z0-9_]{2,})\b/);
        if (idMatch) {
          const idx = src.indexOf(idMatch[1]);
          if (idx !== -1) {
            matchedSpan = makeSpan(lineStarts, idx, idx + idMatch[1].length, { phase: '04', tokenType: 'GIMPLE', label: line.trim() });
          }
        }
        gimpleLines.push({ id: `gimple-${gimpleLines.length}`, text: line, span: matchedSpan });
      }
    }

    return { instructions, gimpleLines };
  }

  // -------------------------------------------------------------------
  // Phase 05: Code Optimization
  // -------------------------------------------------------------------
  function optimizeIR(irInstructions, optLevel) {
    const optimized = [];
    const constMap = new Map();
    const isZero = optLevel === '-O0';

    for (const instr of irInstructions) {
      if (isZero) {
        optimized.push({
          ...instr,
          id: `opt-${optimized.length}`,
          lineNo: optimized.length + 1,
          span: { ...instr.span, phase: '05', tokenType: 'Unoptimized', label: `Opt (${optLevel}): ${instr.text.trim()}` },
          extraSpans: instr.originSpans || []
        });
        continue;
      }

      if (instr.op && /^-?\d+$/.test(instr.leftArg) && /^-?\d+$/.test(instr.rightArg)) {
        const a = Number(instr.leftArg);
        const b = Number(instr.rightArg);
        let res = null;
        if (instr.op === '+') res = a + b;
        else if (instr.op === '-') res = a - b;
        else if (instr.op === '*') res = a * b;
        else if (instr.op === '/' && b !== 0) res = Math.trunc(a / b);

        if (res !== null) {
          constMap.set(instr.lhs, { val: String(res), spans: [instr.span, ...(instr.originSpans || [])] });
          const text = `  ${instr.lhs} = ${res}    ; folded (${a} ${instr.op} ${b})`;
          optimized.push({
            id: `opt-${optimized.length}`,
            lineNo: optimized.length + 1,
            text,
            pass: 'Constant Folding',
            span: { ...instr.span, phase: '05', tokenType: 'ConstantFolding', label: `Folded ${a} ${instr.op} ${b} -> ${res}` },
            extraSpans: instr.originSpans || []
          });
          continue;
        }
      }

      if (instr.op === '*' && (instr.rightArg === '1' || instr.leftArg === '1')) {
        const kept = instr.rightArg === '1' ? instr.leftArg : instr.rightArg;
        const text = `  ${instr.lhs} = ${kept}    ; algebraic identity (* 1)`;
        optimized.push({
          id: `opt-${optimized.length}`,
          lineNo: optimized.length + 1,
          text,
          pass: 'Algebraic Simplification',
          span: { ...instr.span, phase: '05', tokenType: 'AlgebraicOpt', label: `Simplified identity (* 1)` },
          extraSpans: instr.originSpans || []
        });
        continue;
      }
      if (instr.op === '+' && (instr.rightArg === '0' || instr.leftArg === '0')) {
        const kept = instr.rightArg === '0' ? instr.leftArg : instr.rightArg;
        const text = `  ${instr.lhs} = ${kept}    ; algebraic identity (+ 0)`;
        optimized.push({
          id: `opt-${optimized.length}`,
          lineNo: optimized.length + 1,
          text,
          pass: 'Algebraic Simplification',
          span: { ...instr.span, phase: '05', tokenType: 'AlgebraicOpt', label: `Simplified identity (+ 0)` },
          extraSpans: instr.originSpans || []
        });
        continue;
      }

      if (instr.isAssign && constMap.has(instr.rhsRef)) {
        const entry = constMap.get(instr.rhsRef);
        const text = `  ${instr.lhs} = ${entry.val}    ; copy-propagated ${instr.rhsRef}`;
        optimized.push({
          id: `opt-${optimized.length}`,
          lineNo: optimized.length + 1,
          text,
          pass: 'Copy Propagation',
          span: { ...instr.span, phase: '05', tokenType: 'CopyProp', label: `Propagated ${instr.lhs} = ${entry.val}` },
          extraSpans: entry.spans
        });
        continue;
      }

      optimized.push({
        id: `opt-${optimized.length}`,
        lineNo: optimized.length + 1,
        text: instr.text,
        span: { ...instr.span, phase: '05', tokenType: 'OptimizedIR', label: `Opt: ${instr.text.trim()}` },
        extraSpans: instr.originSpans || []
      });
    }

    return optimized;
  }

  // -------------------------------------------------------------------
  // Phase 06: Target Code Generation (Real .loc / javap -l + Preview)
  // -------------------------------------------------------------------
  function generateTargetCode(optInstructions, artifacts, src, lineStarts, lang) {
    const { spanFromLine } = window.CompilerPhases.Spans;
    const targetLines = [];
    const realTarget = artifacts?.targetCode || '';

    if (realTarget && (lang === 'c' || lang === 'cpp')) {
      const raw = realTarget.split('\n');
      let currentLoc = { line: 1, col: 1 };
      for (const line of raw) {
        const locMatch = line.match(/^\s*\.loc\s+\d+\s+(\d+)\s+(\d+)/);
        if (locMatch) {
          currentLoc = { line: Number(locMatch[1]), col: Number(locMatch[2]) };
          continue;
        }
        const trimmed = line.trim();
        if (!trimmed || /^\.(file|cfi_|ident|def|scl|type|endef|seh_|section|text|globl|p2align|align)/.test(trimmed)) {
          continue;
        }
        const sp = spanFromLine(src, lineStarts, currentLoc.line, currentLoc.col, {
          phase: '06',
          tokenType: 'x86-64',
          label: `ASM: ${trimmed}`
        });
        targetLines.push({ id: `asm-${targetLines.length}`, lineNo: targetLines.length + 1, text: line, span: sp });
      }
      if (targetLines.length > 0) {
        return { mode: 'real', subtitle: artifacts.targetKind, lines: targetLines };
      }
    }

    if (realTarget && lang === 'java') {
      const rawLines = realTarget.split('\n');
      const pcLineEntries = [];
      let inLineTable = false;
      for (const l of rawLines) {
        if (l.includes('LineNumberTable:')) {
          inLineTable = true;
          continue;
        }
        if (inLineTable) {
          const m = l.match(/^\s*line\s+(\d+):\s+(\d+)/);
          if (m) {
            pcLineEntries.push({ line: Number(m[1]), pc: Number(m[2]) });
          } else if (l.trim() && !l.includes('LocalVariableTable')) {
            inLineTable = false;
          }
        }
      }

      const lookupJavaLine = (pc) => {
        let best = 1;
        for (const e of pcLineEntries) {
          if (e.pc <= pc) best = e.line;
        }
        return best;
      };

      for (const l of rawLines) {
        const bcMatch = l.match(/^\s*(\d+):\s+(.+)$/);
        if (bcMatch) {
          const pc = Number(bcMatch[1]);
          const srcLine = lookupJavaLine(pc);
          const sp = spanFromLine(src, lineStarts, srcLine, 1, {
            phase: '06',
            tokenType: 'JVM Bytecode',
            label: `Bytecode ${bcMatch[1]}: ${bcMatch[2].trim()}`
          });
          targetLines.push({ id: `bc-${targetLines.length}`, lineNo: targetLines.length + 1, text: l, span: sp });
        }
      }
      if (targetLines.length > 0) {
        return { mode: 'real', subtitle: artifacts.targetKind, lines: targetLines };
      }
    }

    for (const instr of optInstructions) {
      const t = instr.text.trim();
      let asmText = `  ; ${t}`;
      if (t.startsWith('FUNC_BEGIN')) {
        asmText = `${t.replace('FUNC_BEGIN ', '').split('(')[0]}:`;
      } else if (t === 'FUNC_END') {
        asmText = `  ret`;
      } else if (t.startsWith('return ')) {
        const val = t.slice(7).split(';')[0].trim();
        asmText = `  mov eax, ${val}\n  ret`;
      } else if (t.includes(' = call ')) {
        asmText = `  call ${t.split('call ')[1].split(',')[0]}\n  mov ${t.split('=')[0].trim()}, eax`;
      } else if (t.includes(' = ')) {
        const [lhs, rhs] = t.split(';')[0].split('=').map((s) => s.trim());
        asmText = `  mov [${lhs}], ${rhs}`;
      } else if (t.startsWith('ifFalse')) {
        asmText = `  cmp ${t.slice(8).replace('goto', '; jz')}`;
      } else if (t.endsWith(':')) {
        asmText = t;
      }

      for (const subLine of asmText.split('\n')) {
        targetLines.push({
          id: `tgt-${targetLines.length}`,
          lineNo: targetLines.length + 1,
          text: subLine,
          span: { ...instr.span, phase: '06', tokenType: 'Target', label: `Target: ${subLine.trim()}` },
          extraSpans: instr.extraSpans || []
        });
      }
    }

    return {
      mode: 'lowered',
      subtitle: lang === 'java' ? 'JVM Bytecode' : 'Target Assembly',
      lines: targetLines
    };
  }

  window.CompilerPhases.Codegen = {
    generateIR,
    optimizeIR,
    generateTargetCode
  };
})();
