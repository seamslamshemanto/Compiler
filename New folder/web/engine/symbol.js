/* =====================================================================
   Symbol Table Manager (Scopes, Bindings & Declaration Lookup)
   ===================================================================== */

(() => {
  'use strict';

  window.CompilerPhases = window.CompilerPhases || {};

  function createSymbolTable() {
    const symbols = [];
    const declMap = new Map();

    function addBinding(name, kind, dataType, scope, span) {
      const sym = {
        id: `sym-${symbols.length}`,
        name,
        kind,
        dataType,
        scope,
        line: span.line,
        span
      };
      symbols.push(sym);
      if (!declMap.has(name)) declMap.set(name, sym);
      return sym;
    }

    function lookup(name) {
      return declMap.get(name);
    }

    function entries() {
      return symbols;
    }

    return { addBinding, lookup, entries };
  }

  window.CompilerPhases.SymbolTable = { createSymbolTable };
})();
