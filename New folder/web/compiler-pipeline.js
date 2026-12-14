/* =====================================================================
   DEMON LORD COMPILER — 6-Phase Pipeline Coordinator
   Orchestrates: lexer, parser, ast, symbol, semantic, and codegen.
   ===================================================================== */

(() => {
  'use strict';

  function runPipeline(src, lang, options = {}) {
    const { KEYWORDS, TYPES, computeLineStarts, offsetToLineCol } = window.CompilerPhases.Spans;
    const { tokenize } = window.CompilerPhases.Lexer;
    const { parseAst } = window.CompilerPhases.Parser;
    const { analyzeSemantics } = window.CompilerPhases.Semantic;
    const { generateIR, optimizeIR, generateTargetCode } = window.CompilerPhases.Codegen;

    const lineStarts = computeLineStarts(src);
    const lex = tokenize(src, lang, lineStarts);
    const syn = parseAst(lex.tokens, src, lang, lineStarts);
    const sem = analyzeSemantics(syn.ast, lex.tokens, options.diagnostics || [], src, lineStarts);
    const ir = generateIR(syn.ast, options.artifacts, src, lineStarts);
    const opt = optimizeIR(ir.instructions, options.optLevel || '-O2');
    const codegen = generateTargetCode(opt, options.artifacts, src, lineStarts, lang);

    const allErrors = [...lex.errors, ...syn.errors, ...sem.errors];

    return {
      lineStarts,
      tokens: lex.tokens,
      ast: syn.ast,
      symbols: sem.symbols,
      semanticItems: sem.items,
      ir: ir.instructions,
      gimpleLines: ir.gimpleLines,
      optimized: opt,
      codegen,
      errors: allErrors
    };
  }

  const { KEYWORDS, TYPES, offsetToLineCol } = window.CompilerPhases.Spans;
  window.CompilerPipeline = {
    KEYWORDS,
    TYPES,
    runPipeline,
    offsetToLineCol
  };
})();
