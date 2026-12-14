/* =====================================================================
   Shared Language Tables & Character-Offset Source Span Utilities
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  const KEYWORDS = new Set([
    'auto', 'break', 'case', 'catch', 'class', 'const', 'constexpr', 'continue',
    'default', 'delete', 'do', 'else', 'enum', 'explicit', 'export', 'extends',
    'false', 'final', 'finally', 'for', 'friend', 'goto', 'if', 'implements',
    'import', 'inline', 'instanceof', 'interface', 'mutable', 'namespace', 'new',
    'noexcept', 'null', 'nullptr', 'operator', 'override', 'package', 'private',
    'protected', 'public', 'record', 'register', 'return', 'sealed', 'sizeof',
    'static', 'static_cast', 'struct', 'super', 'switch', 'template', 'this',
    'throw', 'throws', 'true', 'try', 'typedef', 'typename', 'union', 'using',
    'virtual', 'volatile', 'while', 'yield', 'permits'
  ]);

  const TYPES = new Set([
    'bool', 'boolean', 'byte', 'char', 'char16_t', 'char32_t', 'double', 'float',
    'int', 'int16_t', 'int32_t', 'int64_t', 'int8_t', 'long', 'short', 'signed',
    'size_t', 'uint16_t', 'uint32_t', 'uint64_t', 'uint8_t', 'unsigned', 'void',
    'wchar_t', 'var', 'String', 'Scanner', 'System', 'Math', 'Arrays', 'List',
    'ArrayList', 'Map', 'HashMap', 'Set', 'HashSet', 'Integer', 'Long', 'Double',
    'IntSummaryStatistics', 'std', 'vector', 'string', 'unique_ptr', 'shared_ptr',
    'priority_queue', 'pair', 'cout', 'cin', 'endl', 'printf', 'scanf', 'malloc',
    'calloc', 'free'
  ]);

  function computeLineStarts(src) {
    const starts = [0];
    for (let i = 0; i < src.length; i++) {
      if (src[i] === '\n') starts.push(i + 1);
    }
    return starts;
  }

  function offsetToLineCol(lineStarts, offset) {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lineStarts[mid] <= offset) lo = mid + 1;
      else hi = mid - 1;
    }
    const lineIdx = Math.max(0, hi);
    return {
      line: lineIdx + 1,
      col: (offset - lineStarts[lineIdx]) + 1
    };
  }

  function makeSpan(lineStarts, startOffset, endOffset, extra = {}) {
    const startPos = offsetToLineCol(lineStarts, startOffset);
    const endPos = offsetToLineCol(lineStarts, Math.max(startOffset, endOffset - 1));
    return {
      startOffset,
      endOffset,
      line: startPos.line,
      startCol: startPos.col,
      endCol: endPos.col + 1,
      ...extra
    };
  }

  function spanFromLine(src, lineStarts, line, col = 1, extra = {}) {
    const lineIdx = Math.max(0, Math.min(line - 1, lineStarts.length - 1));
    const lineStart = lineStarts[lineIdx];
    const nextStart = lineIdx + 1 < lineStarts.length ? lineStarts[lineIdx + 1] - 1 : src.length;
    const rawLine = src.slice(lineStart, nextStart);
    const trimmedLen = rawLine.trimEnd().length;
    const leadWs = rawLine.length - rawLine.trimStart().length;

    let startOffset = lineStart + Math.max(0, Math.min(col - 1, trimmedLen));
    if (col <= 1) startOffset = lineStart + Math.min(leadWs, trimmedLen);
    let endOffset = lineStart + Math.max(startOffset - lineStart + 1, trimmedLen);

    if (col > 1 && startOffset < lineStart + trimmedLen) {
      let endTok = startOffset;
      while (endTok < lineStart + trimmedLen && !/\s|;/.test(src[endTok])) endTok++;
      endOffset = Math.max(startOffset + 1, endTok);
    }

    return makeSpan(lineStarts, startOffset, endOffset, extra);
  }

  window.CompilerPhases.Spans = {
    KEYWORDS,
    TYPES,
    computeLineStarts,
    offsetToLineCol,
    makeSpan,
    spanFromLine
  };
})();
