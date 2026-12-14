/* =====================================================================
   PolyCompile Studio — Two-Stage Compiler Frontend Application
   ===================================================================== */

(() => {
  'use strict';

  // -------------------------------------------------------------------
  // Language Metadata, Standards & Starter Templates
  // -------------------------------------------------------------------
  const LANG_CONFIG = {
    c: {
      label: 'C',
      filename: 'main.c',
      dotColor: '#0ea5e9',
      standards: [
        { value: 'c23', label: 'C23' },
        { value: 'c17', label: 'C17 (Default)' },
        { value: 'c11', label: 'C11' },
        { value: 'c99', label: 'C99' }
      ],
      defaultStd: 'c17'
    },
    cpp: {
      label: 'C++',
      filename: 'main.cpp',
      dotColor: '#6366f1',
      standards: [
        { value: 'c++23', label: 'C++23' },
        { value: 'c++20', label: 'C++20 (Default)' },
        { value: 'c++17', label: 'C++17' },
        { value: 'c++14', label: 'C++14' }
      ],
      defaultStd: 'c++20'
    },
    java: {
      label: 'Java',
      filename: 'Main.java',
      dotColor: '#f97316',
      standards: [
        { value: '25', label: 'JDK 25 (Default)' },
        { value: '21', label: 'JDK 21 LTS' },
        { value: '17', label: 'JDK 17 LTS' }
      ],
      defaultStd: '25'
    }
  };

  const TEMPLATES = {
    c: {
      hello: {
        name: 'Simple Sum',
        stdin: '',
        testCases: [
          { name: 'Sum 5 + 10', input: '', expected: 'Sum = 15' }
        ],
        code: `#include <stdio.h>

int main() {
    int a = 5;
    int b = 10;
    int sum = a + b;
    printf("Sum = %d\\n", sum);
    return 0;
}
`
      },
      pointers: {
        name: 'Structs & Dynamic Array',
        stdin: '4\n10 25 15 30\n',
        testCases: [
          { name: '4 Numbers', input: '4\n10 25 15 30\n', expected: 'Count: 4 | Sum: 80 | Avg: 20.00' }
        ],
        code: `#include <stdio.h>
#include <stdlib.h>

typedef struct {
    int *data;
    size_t len;
} IntVec;

int main(void) {
    size_t n = 0;
    if (scanf("%zu", &n) != 1 || n == 0) return 0;

    IntVec vec = { malloc(n * sizeof(int)), n };
    if (!vec.data) return 1;

    long long sum = 0;
    for (size_t i = 0; i < vec.len; ++i) {
        scanf("%d", &vec.data[i]);
        sum += vec.data[i];
    }

    printf("Count: %zu | Sum: %lld | Avg: %.2f\\n",
           vec.len, sum, (double)sum / (double)vec.len);

    free(vec.data);
    return 0;
}
`
      },
      sieve: {
        name: 'Prime Sieve (Eratosthenes)',
        stdin: '30\n',
        testCases: [
          { name: 'Primes <= 30', input: '30\n', expected: '2 3 5 7 11 13 17 19 23 29' }
        ],
        code: `#include <stdio.h>
#include <stdbool.h>
#include <stdlib.h>

int main(void) {
    int limit = 30;
    if (scanf("%d", &limit) != 1 || limit < 2) return 0;

    bool *is_prime = calloc((size_t)limit + 1, sizeof(bool));
    for (int i = 2; i <= limit; ++i) is_prime[i] = true;

    for (int p = 2; p * p <= limit; ++p) {
        if (is_prime[p]) {
            for (int m = p * p; m <= limit; m += p) {
                is_prime[m] = false;
            }
        }
    }

    bool first = true;
    for (int i = 2; i <= limit; ++i) {
        if (is_prime[i]) {
            printf("%s%d", first ? "" : " ", i);
            first = false;
        }
    }
    printf("\\n");
    free(is_prime);
    return 0;
}
`
      }
    },

    cpp: {
      hello: {
        name: 'Simple Sum',
        stdin: '',
        testCases: [
          { name: 'Sum 5 + 10', input: '', expected: 'Sum = 15' }
        ],
        code: `#include <iostream>
using namespace std;

int main() {
    int a = 5;
    int b = 10;
    int sum = a + b;
    cout << "Sum = " << sum << endl;
    return 0;
}
`
      },
      dijkstra: {
        name: 'Dijkstra Shortest Path',
        stdin: '4 4\n1 2 4\n1 3 1\n3 2 2\n2 4 3\n',
        testCases: [
          { name: '4-Node Graph', input: '4 4\n1 2 4\n1 3 1\n3 2 2\n2 4 3\n', expected: '0 3 1 6' }
        ],
        code: `#include <iostream>
#include <limits>
#include <queue>
#include <utility>
#include <vector>

int main() {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    int n, m;
    if (!(std::cin >> n >> m)) return 0;

    using Edge = std::pair<int, int>;
    std::vector<std::vector<Edge>> adj(n + 1);
    for (int i = 0; i < m; ++i) {
        int u, v, w;
        std::cin >> u >> v >> w;
        adj[u].push_back({v, w});
        adj[v].push_back({u, w});
    }

    const long long INF = std::numeric_limits<long long>::max() / 4;
    std::vector<long long> dist(n + 1, INF);
    std::priority_queue<std::pair<long long, int>, std::vector<std::pair<long long, int>>, std::greater<>> pq;

    dist[1] = 0;
    pq.push({0, 1});

    while (!pq.empty()) {
        auto [d, u] = pq.top();
        pq.pop();
        if (d > dist[u]) continue;
        for (auto [v, w] : adj[u]) {
            if (dist[u] + w < dist[v]) {
                dist[v] = dist[u] + w;
                pq.push({dist[v], v});
            }
        }
    }

    for (int i = 1; i <= n; ++i) {
        if (i > 1) std::cout << ' ';
        std::cout << (dist[i] >= INF ? -1 : dist[i]);
    }
    std::cout << '\\n';
    return 0;
}
`
      },
      oop: {
        name: 'Smart Pointers & Polymorphism',
        stdin: '3.0 4.0\n5.0\n',
        testCases: [
          { name: 'Rect & Circle', input: '3.0 4.0\n5.0\n', expected: 'Rectangle area: 12.00\nCircle area: 78.54' }
        ],
        code: `#include <cmath>
#include <iomanip>
#include <iostream>
#include <memory>
#include <string>
#include <vector>

class Shape {
public:
    virtual ~Shape() = default;
    virtual std::string name() const = 0;
    virtual double area() const = 0;
};

class Rectangle final : public Shape {
    double w_, h_;
public:
    Rectangle(double w, double h) : w_(w), h_(h) {}
    std::string name() const override { return "Rectangle"; }
    double area() const override { return w_ * h_; }
};

class Circle final : public Shape {
    double r_;
public:
    explicit Circle(double r) : r_(r) {}
    std::string name() const override { return "Circle"; }
    double area() const override { return 3.141592653589793 * r_ * r_; }
};

int main() {
    double w = 3, h = 4, r = 5;
    std::cin >> w >> h >> r;

    std::vector<std::unique_ptr<Shape>> shapes;
    shapes.push_back(std::make_unique<Rectangle>(w, h));
    shapes.push_back(std::make_unique<Circle>(r));

    std::cout << std::fixed << std::setprecision(2);
    for (const auto &s : shapes) {
        std::cout << s->name() << " area: " << s->area() << '\\n';
    }
    return 0;
}
`
      }
    },

    java: {
      hello: {
        name: 'Simple Sum',
        stdin: '',
        testCases: [
          { name: 'Sum 5 + 10', input: '', expected: 'Sum = 15' }
        ],
        code: `public class Main {
    public static void main(String[] args) {
        int a = 5;
        int b = 10;
        int sum = a + b;
        System.out.println("Sum = " + sum);
    }
}
`
      },
      records: {
        name: 'Java Records & Switch Pattern',
        stdin: 'circle 5\nrect 4 6\n',
        testCases: [
          { name: 'Shapes', input: 'circle 5\nrect 4 6\n', expected: 'Circle -> 78.54\nRect -> 24.00' }
        ],
        code: `import java.util.*;

public class Main {
    sealed interface Shape permits Circle, Rect {}
    record Circle(double r) implements Shape {}
    record Rect(double w, double h) implements Shape {}

    static double area(Shape s) {
        return switch (s) {
            case Circle(double r) -> Math.PI * r * r;
            case Rect(double w, double h) -> w * h;
        };
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        while (sc.hasNext()) {
            String kind = sc.next().toLowerCase();
            if (kind.equals("circle") && sc.hasNextDouble()) {
                double r = sc.nextDouble();
                System.out.printf("Circle -> %.2f%n", area(new Circle(r)));
            } else if (kind.equals("rect") && sc.hasNextDouble()) {
                double w = sc.nextDouble();
                double h = sc.nextDouble();
                System.out.printf("Rect -> %.2f%n", area(new Rect(w, h)));
            }
        }
    }
}
`
      },
      dp: {
        name: '0/1 Knapsack DP',
        stdin: '3 50\n10 60\n20 100\n30 120\n',
        testCases: [
          { name: 'Classic Knapsack', input: '3 50\n10 60\n20 100\n30 120\n', expected: 'Max Value: 220' }
        ],
        code: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;

        int n = sc.nextInt();
        int cap = sc.nextInt();
        int[] dp = new int[cap + 1];

        for (int i = 0; i < n; i++) {
            int w = sc.nextInt();
            int v = sc.nextInt();
            for (int c = cap; c >= w; c--) {
                dp[c] = Math.max(dp[c], dp[c - w] + v);
            }
        }
        System.out.println("Max Value: " + dp[cap]);
    }
}
`
      }
    }
  };

  // -------------------------------------------------------------------
  // Application State
  // -------------------------------------------------------------------
  const STORAGE_SNIPPETS_KEY = 'polycompile_snippets_v1';
  const STORAGE_HISTORY_KEY = 'polycompile_history_v1';
  const STORAGE_THEME_KEY = 'polycompile_theme_v1';

  const state = {
    stage: 'landing',
    language: 'cpp',
    multiMode: false,
    std: 'c++20',
    stds: { c: 'c17', cpp: 'c++20', java: '25' },
    buffers: {
      c: TEMPLATES.c.hello.code,
      cpp: TEMPLATES.cpp.hello.code,
      java: TEMPLATES.java.hello.code
    },
    optLevel: '-O2',
    timeoutMs: 5000,
    fontSize: 14,
    wordWrap: false,
    stackedLayout: false,
    inputTab: 'stdin',
    outputTab: 'phases',
    activePhase: '01',
    ioExpanded: false,
    activeSourceSpan: null,
    pipeline: null,
    tokenFilter: 'ALL',
    isRunning: false,
    testCases: [],
    diagnostics: [],
    lastResult: null,
    allResults: {},
    snippets: loadJsonStorage(STORAGE_SNIPPETS_KEY, []),
    history: loadJsonStorage(STORAGE_HISTORY_KEY, [])
  };

  // -------------------------------------------------------------------
  // DOM References
  // -------------------------------------------------------------------
  const $ = (id) => document.getElementById(id);

  const stageLanding = $('stage-landing');
  const stageWorkbench = $('stage-workbench');

  const codeTextarea = $('code-textarea');
  const codeHighlightInner = $('code-highlight-inner');
  const codeHighlight = $('code-highlight');
  const lineGutter = $('line-gutter');
  const activeLineHighlight = $('active-line-highlight');
  const editorContainer = $('editor-container');

  const stdinTextarea = $('stdin-textarea');
  const templateSelect = $('template-select');

  // -------------------------------------------------------------------
  // Syntax Highlighter + Synchronized Active Source Span Layering
  // -------------------------------------------------------------------
  const KEYWORDS = window.CompilerPipeline.KEYWORDS;
  const TYPES = window.CompilerPipeline.TYPES;

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function buildActiveHighlightRanges(span) {
    if (!span || span.startOffset == null || span.endOffset == null) return [];
    const ranges = [{ start: span.startOffset, end: span.endOffset, cls: 'src-span-highlight' }];
    if (Array.isArray(span.extraSpans)) {
      for (const ex of span.extraSpans) {
        if (ex && ex.startOffset != null && ex.endOffset != null) {
          ranges.push({ start: ex.startOffset, end: ex.endOffset, cls: 'src-span-highlight' });
        }
      }
    }
    if (span.declSpan && span.declSpan.startOffset != null) {
      ranges.push({ start: span.declSpan.startOffset, end: span.declSpan.endOffset, cls: 'src-span-decl' });
    }
    return ranges;
  }

  function renderTextWithRanges(text, baseOffset, ranges, tokenClass) {
    if (!text) return '';
    const segStart = baseOffset;
    const segEnd = baseOffset + text.length;

    const overlapping = ranges.filter((r) => r.end > segStart && r.start < segEnd);
    let innerHtml = '';
    if (overlapping.length === 0) {
      innerHtml = escapeHtml(text);
    } else {
      const cuts = new Set([segStart, segEnd]);
      for (const r of overlapping) {
        cuts.add(Math.max(segStart, r.start));
        cuts.add(Math.min(segEnd, r.end));
      }
      const sorted = Array.from(cuts).sort((a, b) => a - b);
      for (let k = 0; k < sorted.length - 1; k++) {
        const a = sorted[k];
        const b = sorted[k + 1];
        const piece = escapeHtml(text.slice(a - segStart, b - segStart));
        const activeRange = overlapping.find((r) => r.start <= a && r.end >= b);
        innerHtml += activeRange ? `<mark class="${activeRange.cls}">${piece}</mark>` : piece;
      }
    }

    return tokenClass ? `<span class="${tokenClass}">${innerHtml}</span>` : innerHtml;
  }

  function highlightCode(src, activeSpan = null) {
    const ranges = buildActiveHighlightRanges(activeSpan);
    let out = '';
    let i = 0;
    const n = src.length;

    while (i < n) {
      const ch = src[i];
      const next = i + 1 < n ? src[i + 1] : '';

      if (ch === '/' && next === '/') {
        const end = src.indexOf('\n', i);
        const slice = end === -1 ? src.slice(i) : src.slice(i, end);
        out += renderTextWithRanges(slice, i, ranges, 'tok-com');
        i += slice.length;
        continue;
      }

      if (ch === '/' && next === '*') {
        const end = src.indexOf('*/', i + 2);
        const slice = end === -1 ? src.slice(i) : src.slice(i, end + 2);
        out += renderTextWithRanges(slice, i, ranges, 'tok-com');
        i += slice.length;
        continue;
      }

      if (ch === '#' && (i === 0 || src[i - 1] === '\n' || /^\s+$/.test(src.slice(src.lastIndexOf('\n', i) + 1, i)))) {
        const end = src.indexOf('\n', i);
        const slice = end === -1 ? src.slice(i) : src.slice(i, end);
        out += renderTextWithRanges(slice, i, ranges, 'tok-pp');
        i += slice.length;
        continue;
      }

      if (ch === '"' || ch === "'") {
        const quote = ch;
        let j = i + 1;
        while (j < n) {
          if (src[j] === '\\') j += 2;
          else if (src[j] === quote) { j++; break; }
          else if (src[j] === '\n') break;
          else j++;
        }
        out += renderTextWithRanges(src.slice(i, j), i, ranges, 'tok-str');
        i = j;
        continue;
      }

      if ((ch >= '0' && ch <= '9') && (i === 0 || !/[A-Za-z0-9_$]/.test(src[i - 1]))) {
        let j = i;
        while (j < n && /[0-9a-fA-FxXbBoO._'uUlLfF]/.test(src[j])) j++;
        out += renderTextWithRanges(src.slice(i, j), i, ranges, 'tok-num');
        i = j;
        continue;
      }

      if (/[A-Za-z_$]/.test(ch)) {
        let j = i + 1;
        while (j < n && /[A-Za-z0-9_$]/.test(src[j])) j++;
        const word = src.slice(i, j);
        let k = j;
        while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
        const isCall = src[k] === '(';

        let cls = '';
        if (KEYWORDS.has(word)) cls = 'tok-kw';
        else if (TYPES.has(word)) cls = 'tok-type';
        else if (isCall) cls = 'tok-fn';

        out += renderTextWithRanges(word, i, ranges, cls);
        i = j;
        continue;
      }

      out += renderTextWithRanges(ch, i, ranges, '');
      i++;
    }

    if (src.endsWith('\n')) {
      out += ' ';
    }
    return out;
  }

  // -------------------------------------------------------------------
  // Editor Rendering, Gutter, Cursor & Scroll Sync
  // -------------------------------------------------------------------
  function renderEditor() {
    const val = codeTextarea.value;
    codeHighlightInner.innerHTML = highlightCode(val, state.activeSourceSpan);
    updateGutterAndCursor();
  }

  function updateGutterAndCursor() {
    const val = codeTextarea.value;
    const lines = val.split('\n');
    const lineCount = lines.length;

    const selStart = codeTextarea.selectionStart || 0;
    const selEnd = codeTextarea.selectionEnd || 0;
    const beforeCursor = val.slice(0, selStart);
    const currentLine = beforeCursor.split('\n').length;
    const lastNl = beforeCursor.lastIndexOf('\n');
    const currentCol = selStart - lastNl;

    const liveResult = window.CompilerPipeline.runPipeline(val, state.language, {
      diagnostics: state.diagnostics,
      artifacts: state.lastResult?.language === state.language ? state.lastResult.compilerArtifacts : null,
      optLevel: state.optLevel
    });
    state.pipeline = liveResult;
    const combinedDiags = liveResult.errors;

    const diagByLine = new Map();
    for (const d of combinedDiags) {
      const ln = d.span?.line || d.line || 1;
      const prev = diagByLine.get(ln);
      if (!prev || String(d.severity).includes('error')) {
        diagByLine.set(ln, d.severity || 'error');
      }
    }

    const gutterFragments = [];
    for (let ln = 1; ln <= lineCount; ln++) {
      let cls = 'gutter-line';
      if (ln === currentLine) cls += ' active-line';
      const sev = diagByLine.get(ln);
      if (sev) {
        cls += String(sev).includes('error') ? ' has-error' : ' has-warning';
      }
      gutterFragments.push(`<div class="${cls}">${ln}</div>`);
    }
    lineGutter.innerHTML = gutterFragments.join('');

    const lineHeight = Math.round(state.fontSize * 1.57);
    const topPx = 12 + (currentLine - 1) * lineHeight - codeTextarea.scrollTop;
    activeLineHighlight.style.top = `${topPx}px`;
    activeLineHighlight.style.height = `${lineHeight}px`;

    const errorLayer = $('error-lines-layer');
    if (errorLayer) {
      const bands = [];
      diagByLine.forEach((sev, ln) => {
        const bandTop = 12 + (ln - 1) * lineHeight - codeTextarea.scrollTop;
        const warnCls = String(sev).includes('error') ? '' : ' warning';
        bands.push(`<div class="error-line-band${warnCls}" style="top:${bandTop}px; height:${lineHeight}px;"></div>`);
      });
      errorLayer.innerHTML = bands.join('');
    }

    const errBanner = $('editor-error-banner');
    if (errBanner) {
      const primaryErr = combinedDiags.find((d) => String(d.severity || 'error').includes('error')) || combinedDiags[0];
      if (primaryErr && !state.multiMode) {
        const sp = primaryErr.span || {};
        errBanner.innerHTML = `
          <span><strong>Phase ${escapeHtml(primaryErr.phase || '03')} (${escapeHtml(primaryErr.phaseName || 'Semantic')})</strong> at <strong>Line ${sp.line || 1}, Col ${sp.startCol || 1}</strong>: ${escapeHtml(primaryErr.message)}</span>
          <button type="button" class="tool-btn accent" id="banner-jump-err-btn">Go to Line ${sp.line || 1}</button>
        `;
        errBanner.classList.remove('hidden');
        $('banner-jump-err-btn')?.addEventListener('click', () => jumpToLine(sp.line || 1, sp.startCol || 1));
      } else {
        errBanner.classList.add('hidden');
      }
    }

    $('cursor-pos').textContent = `Ln ${currentLine}, Col ${currentCol}`;
    $('doc-stats').textContent = `${lineCount} lines · ${val.length} chars`;
    const selStats = $('selection-stats');
    if (selEnd > selStart) {
      selStats.textContent = `${selEnd - selStart} selected`;
      selStats.classList.remove('hidden');
    } else {
      selStats.classList.add('hidden');
    }
  }

  function syncScroll() {
    codeHighlight.scrollTop = codeTextarea.scrollTop;
    codeHighlight.scrollLeft = codeTextarea.scrollLeft;
    lineGutter.scrollTop = codeTextarea.scrollTop;
    updateGutterAndCursor();
  }

  function jumpToLine(line, col = 1) {
    const lines = codeTextarea.value.split('\n');
    const targetLine = Math.max(1, Math.min(line, lines.length));
    let offset = 0;
    for (let i = 0; i < targetLine - 1; i++) {
      offset += lines[i].length + 1;
    }
    offset += Math.max(0, Math.min(col - 1, lines[targetLine - 1].length));

    codeTextarea.focus();
    codeTextarea.setSelectionRange(offset, offset);
    const lineHeight = Math.round(state.fontSize * 1.57);
    codeTextarea.scrollTop = Math.max(0, (targetLine - 4) * lineHeight);
    syncScroll();
  }

  // -------------------------------------------------------------------
  // Stage Switching & Language / Template Loading
  // -------------------------------------------------------------------
  function switchStage(stageName) {
    state.stage = stageName;
    if (stageName === 'workbench') {
      stageLanding.classList.remove('active');
      stageWorkbench.classList.add('active');
      window.location.hash = 'studio';
      setTimeout(() => {
        renderEditor();
        codeTextarea.focus();
      }, 40);
    } else {
      stageWorkbench.classList.remove('active');
      stageLanding.classList.add('active');
      window.location.hash = 'home';
      renderLandingSavedSnippets();
    }
  }

  function setLanguage(lang, templateKey = 'hello', preserveCode = false) {
    clearActiveSourceSpan();
    if (lang === 'all') {
      state.multiMode = true;
      document.querySelectorAll('.lang-seg').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.lang === 'all');
      });
      $('editor-filename').textContent = 'main.c + main.cpp + Main.java';
      $('editor-lang-dot').style.background = 'linear-gradient(135deg, #6366f1, #06b6d4)';
      if ($('editor-lang-select')) $('editor-lang-select').value = 'all';
      editorContainer.classList.add('hidden');
      $('multi-editor-grid').classList.remove('hidden');
      syncMultiEditorsFromBuffers();
      $('run-btn-label').textContent = 'Compile & Run All';
      renderCompilerPhases();
      return;
    }

    if (!LANG_CONFIG[lang]) return;
    state.multiMode = false;
    state.language = lang;
    const cfg = LANG_CONFIG[lang];

    editorContainer.classList.remove('hidden');
    $('multi-editor-grid').classList.add('hidden');
    $('run-btn-label').textContent = 'Compile & Run';

    // Update segmented control & in-editor language dropdown
    document.querySelectorAll('.lang-seg').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
    if ($('editor-lang-select')) $('editor-lang-select').value = lang;

    // Update filename & dot
    $('editor-filename').textContent = cfg.filename;
    $('editor-lang-dot').style.background = cfg.dotColor;
    state.std = state.stds[lang] || cfg.defaultStd;

    // Populate Template dropdown
    const langTemplates = TEMPLATES[lang];
    templateSelect.innerHTML =
      `<option value="">Templates…</option>` +
      Object.entries(langTemplates)
        .map(([k, t]) => `<option value="${k}">${t.name}</option>`)
        .join('');

    if (!preserveCode) {
      applyTemplate(lang, templateKey);
      resetOutputView();
    } else {
      codeTextarea.value = state.buffers[lang] || '';
      state.diagnostics = [];
      if (state.lastResult?.language !== lang) {
        resetOutputView();
      }
      renderEditor();
      if (lang === 'java') updateJavaTabFilename();
      renderCompilerPhases();
    }
  }

  function syncMultiEditorsFromBuffers() {
    ['c', 'cpp', 'java'].forEach((l) => {
      const el = $(`multi-code-${l}`);
      if (el) el.value = state.buffers[l] || '';
    });
  }

  function resetOutputView() {
    setStatusBadge('READY', 'status-idle');
    $('tel-compile-time').textContent = 'Compile: —';
    $('tel-run-time').textContent = 'Run: —';
    $('tel-exit-code').textContent = 'Exit: —';
    $('tel-artifact-size').textContent = 'Size: —';
    $('console-stdout').textContent = '';
    $('console-stdout').classList.add('hidden');
    $('console-stderr-wrap').classList.add('hidden');
    $('console-empty').classList.remove('hidden');
    $('diag-count-pill').classList.add('hidden');
    $('diagnostics-list').innerHTML = `<div class="empty-state"><p>No compiler warnings or errors.</p></div>`;
    $('raw-compile-wrap').classList.add('hidden');
  }

  function applyTemplate(lang, templateKey) {
    const langTemplates = TEMPLATES[lang];
    const tpl = langTemplates[templateKey] || Object.values(langTemplates)[0];
    state.buffers[lang] = tpl.code;
    codeTextarea.value = tpl.code;
    stdinTextarea.value = tpl.stdin || '';
    state.diagnostics = [];
    renderEditor();
    syncMultiEditorsFromBuffers();
    if (lang === 'java') {
      updateJavaTabFilename();
    }
    renderCompilerPhases();
  }

  function updateJavaTabFilename() {
    if (state.language !== 'java') return;
    const match = codeTextarea.value.match(/\bpublic\s+(?:final\s+|abstract\s+)?class\s+([A-Za-z_$][A-Za-z0-9_$]*)/);
    $('editor-filename').textContent = `${match ? match[1] : 'Main'}.java`;
  }

  // -------------------------------------------------------------------
  // Compile & Run Engine Communication
  // -------------------------------------------------------------------
  async function compileAndRun(mode = 'auto') {
    if (state.isRunning) return;
    if (state.multiMode) {
      return compileAndRunAllLanguages(mode);
    }
    const code = codeTextarea.value;
    state.buffers[state.language] = code;
    if (!code.trim()) {
      showToast('Write some code before compiling.');
      return;
    }

    const payload = {
      language: state.language,
      code,
      stdin: stdinTextarea.value,
      std: state.std || LANG_CONFIG[state.language].defaultStd,
      optLevel: state.optLevel,
      timeoutMs: state.timeoutMs,
      warnings: true,
      werror: false,
      flags: '',
      args: '',
      testCases: []
    };

    setRunningUI(true);

    try {
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `HTTP ${res.status}`);
      }

      state.lastResult = data;
      renderExecutionResult(data);
      recordRunHistory(data);
    } catch (err) {
      setStatusBadge('ERROR', 'status-error');
      $('console-empty').classList.add('hidden');
      $('console-stdout').classList.add('hidden');
      $('console-stderr-wrap').classList.remove('hidden');
      $('console-stderr').textContent = `Request failed: ${err.message}\nMake sure CompilerServer is running.`;
    } finally {
      setRunningUI(false);
    }
  }

  async function compileAndRunAllLanguages() {
    if (state.isRunning) return;
    const langs = ['c', 'cpp', 'java'];

    if (!state.multiMode) {
      state.buffers[state.language] = codeTextarea.value;
    } else {
      langs.forEach((l) => {
        const el = $(`multi-code-${l}`);
        if (el) state.buffers[l] = el.value;
      });
    }

    state.allResults = {};
    setRunningUI(true, true);
    switchOutputTab('allrun');

    const pill = $('allrun-count-pill');
    pill.textContent = '0/3';
    pill.classList.remove('hidden', 'success', 'error');

    const grid = $('allrun-results-grid');
    $('allrun-benchmark').classList.add('hidden');
    grid.innerHTML = langs
      .map(
        (l) => `
        <div class="allrun-card" id="allrun-card-${l}">
          <div class="allrun-card-head">
            <strong>${LANG_CONFIG[l].label} (${LANG_CONFIG[l].filename})</strong>
            <span class="status-badge status-running">RUNNING…</span>
          </div>
          <pre>Compiling and executing…</pre>
        </div>
      `
      )
      .join('');

    let completed = 0;
    let passedLangs = 0;

    try {
      await Promise.all(
        langs.map(async (lang) => {
          const code = state.buffers[lang] || '';
          try {
            const res = await fetch('/api/compile', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                language: lang,
                code,
                stdin: stdinTextarea.value,
                std: state.stds[lang] || LANG_CONFIG[lang].defaultStd,
                optLevel: state.optLevel,
                timeoutMs: state.timeoutMs,
                warnings: true,
                werror: false,
                flags: '',
                args: '',
                testCases: []
              })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
            state.allResults[lang] = data;
            if (data.status === 'SUCCESS') passedLangs++;
          } catch (err) {
            state.allResults[lang] = {
              language: lang,
              status: 'ERROR',
              compileTimeMs: 0,
              runTimeMs: 0,
              exitCode: -1,
              stdout: '',
              stderr: err.message
            };
          } finally {
            completed++;
            pill.textContent = `${completed}/3`;
            renderSingleAllRunCard(lang, state.allResults[lang]);
          }
        })
      );

      pill.textContent = `${passedLangs}/3`;
      pill.classList.toggle('success', passedLangs === 3);
      pill.classList.toggle('error', passedLangs < 3);

      setStatusBadge(passedLangs === 3 ? 'ALL 3 PASSED' : `${passedLangs}/3 PASSED`, passedLangs === 3 ? 'status-success' : 'status-warn');
      const totalCompile = langs.reduce((s, l) => s + (state.allResults[l]?.compileTimeMs || 0), 0);
      const totalRun = langs.reduce((s, l) => s + (state.allResults[l]?.runTimeMs || 0), 0);
      $('tel-compile-time').textContent = `Compile: ${totalCompile}ms`;
      $('tel-run-time').textContent = `Run: ${totalRun}ms`;
      $('tel-exit-code').textContent = `Pass: ${passedLangs}/3`;
      $('tel-artifact-size').textContent = '3 Languages';

      renderAllRunBenchmark(langs);
    } finally {
      setRunningUI(false, true);
    }
  }

  function renderSingleAllRunCard(lang, data) {
    const card = $(`allrun-card-${lang}`);
    if (!card || !data) return;
    const isOk = data.status === 'SUCCESS';
    const badgeCls = isOk ? 'status-success' : (data.status === 'TLE' ? 'status-warn' : 'status-error');
    const kb = data.artifactBytes ? `${(data.artifactBytes / 1024).toFixed(1)} KB` : '—';
    const outputText = data.stdout || data.stderr || data.compileOutput || '(no output)';

    card.innerHTML = `
      <div class="allrun-card-head">
        <strong>${LANG_CONFIG[lang].label} <span style="color:var(--text-muted); font-weight:500;">(${escapeHtml(data.sourceFile || LANG_CONFIG[lang].filename)})</span></strong>
        <span class="status-badge ${badgeCls}">${escapeHtml(data.status)}</span>
      </div>
      <div class="allrun-card-meta">
        <span class="telemetry-chip">Compile: ${data.compileTimeMs ?? 0}ms</span>
        <span class="telemetry-chip">Run: ${data.runTimeMs ?? 0}ms</span>
        <span class="telemetry-chip">Exit: ${data.exitCode ?? '—'}</span>
        <span class="telemetry-chip">${kb}</span>
      </div>
      <pre>${escapeHtml(outputText)}</pre>
    `;
  }

  function renderAllRunBenchmark(langs) {
    const wrap = $('allrun-benchmark');
    const totals = langs.map((l) => {
      const r = state.allResults[l] || {};
      return {
        lang: l,
        compile: r.compileTimeMs || 0,
        run: r.runTimeMs || 0,
        total: (r.compileTimeMs || 0) + (r.runTimeMs || 0)
      };
    });
    const maxTotal = Math.max(1, ...totals.map((t) => t.total));

    wrap.innerHTML = `
      <div class="bench-title">
        <span>Parallel Benchmark (C vs C++ vs Java)</span>
        <span style="font-weight:500; font-size:11px;">■ Compile &nbsp; <span style="color:var(--accent-2);">■ Run</span></span>
      </div>
      ${totals
        .map((t) => {
          const cPct = Math.round((t.compile / maxTotal) * 100);
          const rPct = Math.round((t.run / maxTotal) * 100);
          return `
            <div class="bench-row">
              <strong>${LANG_CONFIG[t.lang].label}</strong>
              <div class="bench-track" title="Compile ${t.compile}ms + Run ${t.run}ms">
                <div class="bench-fill-compile" style="width:${cPct}%"></div>
                <div class="bench-fill-run" style="width:${rPct}%"></div>
              </div>
              <span>${t.compile}+${t.run}ms</span>
            </div>
          `;
        })
        .join('')}
    `;
    wrap.classList.remove('hidden');
  }

  function setRunningUI(running, isAll = false) {
    state.isRunning = running;
    $('run-btn').disabled = running;
    $('run-all-btn').disabled = running;
    $('compile-progress-bar').classList.toggle('hidden', !running);
    $('run-spinner').classList.toggle('hidden', !running || isAll);
    $('run-play-icon').classList.toggle('hidden', running && !isAll);
    $('run-all-spinner').classList.toggle('hidden', !(running && isAll));
    $('run-btn-label').textContent = state.multiMode ? 'Compile & Run All' : (running && !isAll ? 'Running…' : 'Compile & Run');
    $('run-all-label').textContent = running && isAll ? 'Running 3…' : '⚡ Run All 3';
    if (running) {
      setStatusBadge(isAll ? 'RUNNING ALL 3…' : 'COMPILING…', 'status-running');
    }
  }

  function setStatusBadge(text, cls) {
    const badge = $('exec-status-badge');
    badge.textContent = text;
    badge.className = `status-badge ${cls}`;
  }

  function renderExecutionResult(data) {
    state.diagnostics = Array.isArray(data.diagnostics) ? data.diagnostics : [];
    updateGutterAndCursor();

    // Telemetry chips
    $('tel-compile-time').textContent = `Compile: ${data.compileTimeMs ?? 0}ms`;
    $('tel-run-time').textContent = `Run: ${data.runTimeMs ?? 0}ms`;
    $('tel-exit-code').textContent = `Exit: ${data.exitCode ?? '—'}`;
    const kb = data.artifactBytes ? `${(data.artifactBytes / 1024).toFixed(1)} KB` : '—';
    $('tel-artifact-size').textContent = `Size: ${kb}`;

    $('cmd-compile-text').textContent = data.compileCommand || '—';
    $('cmd-run-text').textContent = data.runCommand || '—';

    // Status badge
    switch (data.status) {
      case 'SUCCESS':
        setStatusBadge('SUCCESS', 'status-success');
        break;
      case 'TESTS_FAILED':
        setStatusBadge(`${data.passedCount}/${data.totalCount} PASSED`, 'status-warn');
        break;
      case 'COMPILE_ERROR':
        setStatusBadge('COMPILE ERROR', 'status-error');
        break;
      case 'TLE':
      case 'COMPILE_TIMEOUT':
        setStatusBadge('TIME LIMIT EXCEEDED', 'status-warn');
        break;
      default:
        setStatusBadge('RUNTIME ERROR', 'status-error');
    }

    // Console tab
    const emptyEl = $('console-empty');
    const stdoutEl = $('console-stdout');
    const stderrWrap = $('console-stderr-wrap');
    const stderrEl = $('console-stderr');

    emptyEl.classList.add('hidden');
    if (data.stdout) {
      stdoutEl.textContent = data.stdout;
      stdoutEl.classList.remove('hidden');
    } else if (data.compileSuccess && !data.stderr) {
      stdoutEl.textContent = '(Program exited with no standard output)';
      stdoutEl.classList.remove('hidden');
    } else {
      stdoutEl.classList.add('hidden');
    }

    if (data.stderr) {
      stderrEl.textContent = data.stderr;
      stderrWrap.classList.remove('hidden');
    } else {
      stderrWrap.classList.add('hidden');
    }

    // 6 Compiler Phases + Symbol Table + Diagnostics
    renderCompilerPhases();
    renderSymbolTableDrawer();
    renderDiagnostics(data);

    // Choose best bottom tab automatically on compile failure
    if (!data.compileSuccess) {
      switchOutputTab('diagnostics');
    }
  }

  function renderDiagnostics(data) {
    const diagList = $('diagnostics-list');
    const rawWrap = $('raw-compile-wrap');
    const rawPre = $('raw-compile-pre');
    const pill = $('diag-count-pill');

    const diags = state.pipeline?.errors || [];
    if (diags.length > 0) {
      pill.textContent = diags.length;
      pill.classList.remove('hidden');
      const hasErr = diags.some((d) => String(d.severity).includes('error'));
      pill.classList.toggle('error', hasErr);
    } else {
      pill.classList.add('hidden');
    }

    if (diags.length === 0 && !data.compileOutput) {
      diagList.innerHTML = `<div class="empty-state"><p>No compiler warnings or errors.</p></div>`;
      rawWrap.classList.add('hidden');
      return;
    }

    const sourceLines = codeTextarea.value.split('\n');
    diagList.innerHTML = diags
      .map((d, idx) => {
        const sp = d.span || {};
        const lineNum = Math.max(1, sp.line || 1);
        const colNum = Math.max(1, sp.startCol || 1);
        const rawLine = sourceLines[lineNum - 1] ?? '';
        const caretOffset = ' '.repeat(Math.max(0, Math.min(colNum - 1, rawLine.length)));
        return `
          <div class="error-locator-card">
            <div class="error-locator-head">
              <div style="display:flex; align-items:center; gap:8px;">
                <span class="error-phase-tag">Phase ${escapeHtml(d.phase || '03')} · ${escapeHtml(d.phaseName || 'Semantic')}</span>
                <strong style="font-size:12.5px;">Line ${lineNum}, Column ${colNum}</strong>
              </div>
              <button type="button" class="tool-btn accent jump-err-btn" data-err-idx="${idx}">Jump to Line ${lineNum}</button>
            </div>
            <div style="font-size:12.5px;">${escapeHtml(d.message)}</div>
            <pre class="error-caret-snippet">${escapeHtml(rawLine)}\n<span class="error-caret-pointer">${caretOffset}^--- here (Ln ${lineNum}, Col ${colNum})</span></pre>
          </div>
        `;
      })
      .join('');

    diagList.querySelectorAll('.jump-err-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const err = diags[Number(btn.dataset.errIdx)];
        if (err?.span) {
          jumpToLine(err.span.line, err.span.startCol);
          setActiveSourceSpan(err.span, { itemId: `err-${btn.dataset.errIdx}`, scrollEditor: true });
        }
      });
    });

    if (data.compileOutput) {
      rawPre.textContent = data.compileOutput;
      rawWrap.classList.remove('hidden');
    } else {
      rawWrap.classList.add('hidden');
    }
  }

  // -------------------------------------------------------------------
  // Tabs, Snippets, History & Health
  // -------------------------------------------------------------------
  function switchOutputTab(tab) {
    if (tab === 'console') tab = 'phases';
    state.outputTab = tab;
    document.querySelectorAll('[data-output-tab]').forEach((b) => b.classList.toggle('active', b.dataset.outputTab === tab));
    ['phases', 'symbols', 'allrun', 'diagnostics', 'telemetry'].forEach((t) => {
      $(`output-tab-${t}`)?.classList.toggle('active', t === tab);
    });
    if (tab === 'phases') renderCompilerPhases();
    if (tab === 'symbols') renderSymbolTableDrawer();
  }

  // -------------------------------------------------------------------
  // Shared Traceability State (Click-to-Highlight + Bidirectional Sync)
  // -------------------------------------------------------------------
  function setActiveSourceSpan(span, opts = {}) {
    if (!span || span.startOffset == null) {
      clearActiveSourceSpan();
      return;
    }
    const { itemId = null, scrollEditor = true, scrollPhase = false } = opts;

    // Toggle off if user clicked the exact same item again
    if (itemId && state.activeSourceSpan?.itemId === itemId) {
      clearActiveSourceSpan();
      return;
    }

    state.activeSourceSpan = { ...span, itemId };
    codeHighlightInner.innerHTML = highlightCode(codeTextarea.value, state.activeSourceSpan);

    if (scrollEditor && !state.multiMode) {
      const lineHeight = Math.round(state.fontSize * 1.57);
      const targetTop = Math.max(0, (span.line - 3) * lineHeight);
      codeTextarea.scrollTo({ top: targetTop, behavior: 'smooth' });
      setTimeout(syncScroll, 180);
    }

    // Update crisp Trace Status Bar
    const traceBar = $('trace-status-bar');
    const traceText = $('trace-status-text');
    if (traceBar && traceText) {
      const colRange = span.endCol > span.startCol + 1 ? `${span.startCol}–${span.endCol}` : `${span.startCol}`;
      traceText.textContent = `Phase ${span.phase || '01'} • ${span.label || span.tokenType} → Line ${span.line}, Col ${colRange}`;
      traceBar.classList.remove('hidden');
    }

    // Update Mobile/Tablet Sticky Preview Bar
    const mobBar = $('mobile-sticky-code');
    const mobMeta = $('mobile-sticky-meta');
    const mobPre = $('mobile-sticky-pre');
    if (mobBar && mobMeta && mobPre) {
      const lineText = codeTextarea.value.split('\n')[span.line - 1] || '';
      mobMeta.textContent = `Phase ${span.phase || '01'} • Line ${span.line}, Col ${span.startCol}–${span.endCol}`;
      mobPre.textContent = lineText;
      mobBar.classList.remove('hidden');
      mobBar.classList.add('visible');
    }

    // Sync active highlight classes across rendered phase & symbol items
    syncPhaseActiveClasses(itemId, span, scrollPhase);
  }

  function clearActiveSourceSpan() {
    if (!state.activeSourceSpan) return;
    state.activeSourceSpan = null;
    codeHighlightInner.innerHTML = highlightCode(codeTextarea.value, null);
    $('trace-status-bar')?.classList.add('hidden');
    const mobBar = $('mobile-sticky-code');
    if (mobBar) {
      mobBar.classList.add('hidden');
      mobBar.classList.remove('visible');
    }
    document.querySelectorAll('.is-active').forEach((el) => el.classList.remove('is-active'));
  }

  function syncPhaseActiveClasses(itemId, span, scrollPhase) {
    document.querySelectorAll('.is-active').forEach((el) => el.classList.remove('is-active'));
    if (itemId) {
      const target = document.querySelector(`[data-trace-id="${itemId}"]`);
      if (target) {
        target.classList.add('is-active');
        if (scrollPhase) target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }
    }
    // Bidirectional match: highlight matching token/items containing span offset
    if (span) {
      let firstMatched = null;
      document.querySelectorAll('[data-start-offset]').forEach((el) => {
        const s = Number(el.dataset.startOffset);
        const e = Number(el.dataset.endOffset);
        if (s <= span.startOffset && e >= span.endOffset) {
          el.classList.add('is-active');
          if (!firstMatched) firstMatched = el;
        }
      });
      if (scrollPhase && firstMatched) {
        firstMatched.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }

  function handleEditorSourceClick() {
    if (state.multiMode || !state.pipeline) return;
    const pos = codeTextarea.selectionStart;
    const tok = state.pipeline.tokens.find((t) => pos >= t.span.startOffset && pos <= t.span.endOffset);
    if (!tok) return;
    setActiveSourceSpan(tok.span, { itemId: tok.id, scrollEditor: false, scrollPhase: state.outputTab === 'phases' });
  }

  // -------------------------------------------------------------------
  // Engineering-Grade 6-Phase Pipeline & Utility Drawer Renderers
  // -------------------------------------------------------------------
  function renderAstTree(node, isRoot = false) {
    const kids = (node.children || []).map((c) => renderAstTree(c, false)).join('');
    const sp = node.span || { startOffset: 0, endOffset: 0, line: 1, startCol: 1, endCol: 1 };
    return `
      <div class="ast-node ${isRoot ? 'ast-root' : ''}">
        <div class="ast-label is-clickable"
             data-trace-id="${escapeHtml(node.id)}"
             data-start-offset="${sp.startOffset}"
             data-end-offset="${sp.endOffset}"
             title="Click to highlight L${sp.line}:${sp.startCol}-${sp.endCol} in source">
          <span class="ast-kind">${escapeHtml(node.kind)}</span>
          ${node.label ? `<span class="ast-detail">${escapeHtml(node.label)}</span>` : ''}
          <span class="ast-line">L${sp.line}:${sp.startCol}</span>
        </div>
        ${kids}
      </div>
    `;
  }

  function renderNumberedLines(lines, prefix) {
    if (!lines || lines.length === 0) {
      return `<div class="empty-state" style="padding:12px;"><p>No instructions generated.</p></div>`;
    }
    return `
      <div class="ir-code-box">
        ${lines
          .map((item, idx) => {
            const sp = item.span || { startOffset: 0, endOffset: 0, line: 1, startCol: 1, endCol: 1 };
            const passTag = item.pass ? `<span class="ir-pass-tag">${escapeHtml(item.pass)}</span>` : '';
            return `
              <div class="ir-line is-clickable"
                   data-trace-id="${escapeHtml(item.id)}"
                   data-phase-kind="${prefix}"
                   data-start-offset="${sp.startOffset}"
                   data-end-offset="${sp.endOffset}">
                <span class="ir-ln">${item.lineNo || idx + 1}</span>
                <span class="ir-text">${escapeHtml(item.text)}</span>
                ${passTag}
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  function formatLexTokenType(type) {
    if (type === 'PREPROCESSOR') return 'PREPROC';
    if (type === 'IDENTIFIER') return 'ID';
    return type;
  }

  function countAstNodes(node) {
    if (!node) return 0;
    let total = 1;
    (node.children || []).forEach((c) => { total += countAstNodes(c); });
    return total;
  }

  function renderCompilerPhases() {
    const body = $('phases-stage-body');
    if (!body) return;

    const lang = state.language;
    const code = state.multiMode ? (state.buffers[lang] || '') : codeTextarea.value;
    const artifacts = (state.lastResult?.language === lang ? state.lastResult.compilerArtifacts : null) || {};
    const pipeline = window.CompilerPipeline.runPipeline(code, lang, {
      diagnostics: state.lastResult?.language === lang ? (state.lastResult.diagnostics || []) : state.diagnostics,
      artifacts,
      optLevel: state.optLevel
    });
    state.pipeline = pipeline;

    // Keep Symbol Table pill count in sync
    if ($('symbol-count-pill')) {
      $('symbol-count-pill').textContent = pipeline.symbols.length;
    }

    const tokens = pipeline.tokens;
    const sourceLines = code ? code.split('\n').length : 0;

    // Update 6 phase tab badges
    if ($('phase-badge-01')) $('phase-badge-01').textContent = tokens.length;
    if ($('phase-badge-02')) $('phase-badge-02').textContent = 'AST';
    if ($('phase-badge-03')) $('phase-badge-03').textContent = pipeline.semanticItems.length;
    if ($('phase-badge-04')) $('phase-badge-04').textContent = pipeline.ir.length;
    if ($('phase-badge-05')) $('phase-badge-05').textContent = pipeline.optimized.length;
    if ($('phase-badge-06')) $('phase-badge-06').textContent = pipeline.codegen.lines.length;

    const phase = state.activePhase || '01';
    let html = '';

    if (phase === '01') {
      const rows = tokens.length
        ? tokens
            .map((t) => {
              const displayType = formatLexTokenType(t.type);
              return `
                <tr class="is-clickable"
                    data-trace-id="${escapeHtml(t.id)}"
                    data-start-offset="${t.span.startOffset}"
                    data-end-offset="${t.span.endOffset}"
                    title="Line ${t.span.line}, Col ${t.span.startCol}–${t.span.endCol}">
                  <td class="lex-col-line">${t.span.line}</td>
                  <td class="lex-col-type lex-type-${escapeHtml(displayType)}">${escapeHtml(displayType)}</td>
                  <td class="lex-col-lexeme">${escapeHtml(t.lexeme)}</td>
                </tr>`;
            })
            .join('')
        : `<tr><td colspan="3"><div class="empty-state" style="padding:18px;"><p>No tokens recognized.</p></div></td></tr>`;

      html = `
        <div class="phase-meta-bar">
          <span>${tokens.length} tokens recognized</span>
          <span>${sourceLines} source lines</span>
        </div>
        <div class="lex-table-wrap">
          <table class="lex-table">
            <thead>
              <tr>
                <th class="lex-col-line">Line</th>
                <th class="lex-col-type">Token</th>
                <th class="lex-col-lexeme">Lexeme</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    } else if (phase === '02') {
      const nodeCount = countAstNodes(pipeline.ast);
      html = `
        <div class="phase-meta-bar">
          <span>Syntax Analysis · Abstract Syntax Tree</span>
          <span>${nodeCount} AST nodes</span>
        </div>
        <div class="phase-view-scroll">
          <div class="ast-tree">${renderAstTree(pipeline.ast, true)}</div>
        </div>
      `;
    } else if (phase === '03') {
      const semHtml = pipeline.semanticItems.length
        ? pipeline.semanticItems
            .map((s) => `
              <div class="semantic-row is-clickable"
                   data-trace-id="${escapeHtml(s.id)}"
                   data-start-offset="${s.span.startOffset}"
                   data-end-offset="${s.span.endOffset}">
                <span>${escapeHtml(s.summary)}</span>
                <span class="sem-badge">${escapeHtml(s.badge)}</span>
              </div>`)
            .join('')
        : `<div class="empty-state" style="padding:18px;"><p>No semantic bindings or conversions detected.</p></div>`;

      html = `
        <div class="phase-meta-bar">
          <span>${pipeline.semanticItems.length} semantic checks &amp; bindings</span>
          <span>Type &amp; Scope Analysis</span>
        </div>
        <div class="phase-view-scroll">
          <div class="semantic-list">${semHtml}</div>
        </div>
      `;
    } else if (phase === '04') {
      html = `
        <div class="phase-meta-bar">
          <span>${pipeline.ir.length} TAC instructions</span>
          <span>Three-Address Code (ICG)</span>
        </div>
        <div class="phase-view-scroll">
          ${renderNumberedLines(pipeline.ir, 'ir')}
        </div>
      `;
    } else if (phase === '05') {
      html = `
        <div class="phase-meta-bar">
          <span>${pipeline.optimized.length} optimized instructions</span>
          <span>Optimization (${escapeHtml(state.optLevel)})</span>
        </div>
        <div class="phase-view-scroll">
          ${renderNumberedLines(pipeline.optimized, 'opt')}
        </div>
      `;
    } else if (phase === '06') {
      html = `
        <div class="phase-meta-bar">
          <span>${pipeline.codegen.lines.length} target instructions</span>
          <span>${escapeHtml(pipeline.codegen.subtitle)}</span>
        </div>
        <div class="phase-view-scroll">
          ${renderNumberedLines(pipeline.codegen.lines, 'codegen')}
        </div>
      `;
    }

    body.innerHTML = html;

    // Build lookup map from trace-id -> item span payload
    const traceMap = new Map();
    pipeline.tokens.forEach((t) => traceMap.set(t.id, t.span));
    const walkAstMap = (n) => {
      traceMap.set(n.id, n.span);
      (n.children || []).forEach(walkAstMap);
    };
    walkAstMap(pipeline.ast);
    pipeline.semanticItems.forEach((s) => traceMap.set(s.id, { ...s.span, declSpan: s.declSpan }));
    pipeline.ir.forEach((x) => traceMap.set(x.id, x.span));
    pipeline.optimized.forEach((x) => traceMap.set(x.id, { ...x.span, extraSpans: x.extraSpans }));
    pipeline.codegen.lines.forEach((x) => traceMap.set(x.id, { ...x.span, extraSpans: x.extraSpans }));

    body.querySelectorAll('[data-trace-id]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = el.dataset.traceId;
        const sp = traceMap.get(id);
        if (sp) setActiveSourceSpan(sp, { itemId: id, scrollEditor: true, scrollPhase: false });
      });
    });

    // Restore active class if an item is currently selected
    if (state.activeSourceSpan) {
      syncPhaseActiveClasses(state.activeSourceSpan.itemId, state.activeSourceSpan, false);
    }
  }

  function renderSymbolTableDrawer() {
    const body = $('symbols-drawer-body');
    if (!body) return;
    const symbols = state.pipeline?.symbols || [];
    if (symbols.length === 0) {
      body.innerHTML = `<div class="empty-state"><p>No declarations in the symbol table yet.</p></div>`;
      return;
    }
    body.innerHTML = `
      <table class="phase-table">
        <thead>
          <tr><th>Identifier</th><th>Kind</th><th>Type</th><th>Scope</th><th>Line</th></tr>
        </thead>
        <tbody>
          ${symbols
            .map((s) => `
              <tr class="is-clickable" data-sym-id="${escapeHtml(s.id)}">
                <td><strong>${escapeHtml(s.name)}</strong></td>
                <td>${escapeHtml(s.kind)}</td>
                <td>${escapeHtml(s.dataType)}</td>
                <td>${escapeHtml(s.scope)}</td>
                <td>L${s.line}</td>
              </tr>`)
            .join('')}
        </tbody>
      </table>
    `;
    body.querySelectorAll('[data-sym-id]').forEach((row) => {
      row.addEventListener('click', () => {
        const sym = symbols.find((x) => x.id === row.dataset.symId);
        if (sym) {
          setActiveSourceSpan({ ...sym.span, phase: '03', label: `Symbol "${sym.name}" (${sym.dataType})` }, { itemId: sym.id, scrollEditor: true });
        }
      });
    });
  }

  function recordRunHistory(data) {
    const entry = {
      id: Date.now(),
      time: new Date().toLocaleTimeString(),
      language: data.language,
      status: data.status,
      compileTimeMs: data.compileTimeMs,
      runTimeMs: data.runTimeMs,
      code: codeTextarea.value,
      stdin: stdinTextarea.value
    };
    state.history.unshift(entry);
    state.history = state.history.slice(0, 15);
    saveJsonStorage(STORAGE_HISTORY_KEY, state.history);
    renderRunHistory();
  }

  function renderRunHistory() {
    const list = $('run-history-list');
    if (state.history.length === 0) {
      list.innerHTML = `<div class="empty-state"><p>No runs recorded yet.</p></div>`;
      return;
    }
    list.innerHTML = state.history
      .map(
        (h, idx) => `
        <div class="history-item" data-idx="${idx}" title="Click to restore this run">
          <div>
            <strong>${escapeHtml(h.language.toUpperCase())}</strong>
            <span style="color: var(--text-muted); margin-left: 6px;">${escapeHtml(h.time)}</span>
          </div>
          <div>
            <span class="telemetry-chip">${h.compileTimeMs}ms / ${h.runTimeMs}ms</span>
            <span class="status-badge ${h.status === 'SUCCESS' ? 'status-success' : 'status-error'}">${escapeHtml(h.status)}</span>
          </div>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('.history-item').forEach((item) => {
      item.addEventListener('click', () => {
        const h = state.history[Number(item.dataset.idx)];
        setLanguage(h.language, 'hello', true);
        codeTextarea.value = h.code;
        stdinTextarea.value = h.stdin;
        renderEditor();
        showToast('Restored run snapshot');
      });
    });
  }

  function saveCurrentSnippet(customName) {
    const name = (customName || $('snippet-name-input').value || `${state.language.toUpperCase()} Snippet`).trim();
    const snippet = {
      id: String(Date.now()),
      name,
      language: state.language,
      std: state.std,
      code: codeTextarea.value,
      stdin: stdinTextarea.value,
      savedAt: new Date().toLocaleString()
    };
    state.snippets.unshift(snippet);
    state.snippets = state.snippets.slice(0, 30);
    saveJsonStorage(STORAGE_SNIPPETS_KEY, state.snippets);
    $('snippet-name-input').value = '';
    renderSnippetsModal();
    renderLandingSavedSnippets();
    showToast(`Saved "${name}"`);
  }

  function renderSnippetsModal() {
    const list = $('modal-snippets-list');
    if (state.snippets.length === 0) {
      list.innerHTML = `<div class="empty-state"><p>No saved snippets yet.</p></div>`;
      return;
    }
    list.innerHTML = state.snippets
      .map(
        (s, idx) => `
        <div class="snippet-row" data-idx="${idx}">
          <div>
            <div style="font-weight:700; font-size:13.5px;">${escapeHtml(s.name)}</div>
            <div style="font-size:11.5px; color:var(--text-muted);">${escapeHtml(s.language.toUpperCase())} · ${escapeHtml(s.savedAt)}</div>
          </div>
          <div style="display:flex; gap:6px;">
            <button type="button" class="tool-btn accent snip-load-btn">Load</button>
            <button type="button" class="tool-btn snip-del-btn">Delete</button>
          </div>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('.snippet-row').forEach((row) => {
      const idx = Number(row.dataset.idx);
      row.querySelector('.snip-load-btn').addEventListener('click', () => {
        const s = state.snippets[idx];
        setLanguage(s.language, 'hello', true);
        codeTextarea.value = s.code;
        stdinTextarea.value = s.stdin || '';
        renderEditor();
        $('snippets-modal').classList.add('hidden');
        showToast(`Loaded "${s.name}"`);
      });
      row.querySelector('.snip-del-btn').addEventListener('click', () => {
        state.snippets.splice(idx, 1);
        saveJsonStorage(STORAGE_SNIPPETS_KEY, state.snippets);
        renderSnippetsModal();
        renderLandingSavedSnippets();
      });
    });
  }

  function renderLandingSavedSnippets() {
    const sec = $('landing-saved-section');
    const list = $('landing-saved-list');
    if (state.snippets.length === 0) {
      sec.classList.add('hidden');
      return;
    }
    sec.classList.remove('hidden');
    list.innerHTML = state.snippets
      .slice(0, 6)
      .map(
        (s, idx) => `
        <div class="saved-card" data-idx="${idx}">
          <div class="saved-card-head">
            <span class="saved-card-title">${escapeHtml(s.name)}</span>
            <span class="lang-badge-mini">${escapeHtml(s.language.toUpperCase())}</span>
          </div>
          <span style="font-size:12px; color:var(--text-muted);">${escapeHtml(s.savedAt)}</span>
        </div>
      `
      )
      .join('');

    list.querySelectorAll('.saved-card').forEach((card) => {
      card.addEventListener('click', () => {
        const s = state.snippets[Number(card.dataset.idx)];
        setLanguage(s.language, 'hello', true);
        codeTextarea.value = s.code;
        stdinTextarea.value = s.stdin || '';
        switchStage('workbench');
      });
    });
  }

  function formatShortVersion(raw, toolName) {
    const m = raw.match(/(\d+\.\d+(?:\.\d+)?)\s*$/);
    if (m) return `${toolName} ${m[1]} (MinGW-W64)`;
    return raw;
  }

  async function checkBackendHealth() {
    const pill = $('landing-health-pill');
    const text = $('landing-health-text');
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      const tc = data.toolchains || {};
      const cOk = tc.c?.available;
      const cppOk = tc.cpp?.available;
      const javaOk = tc.java?.available;

      pill.classList.add('ready');
      text.textContent = 'All Compilers Online';
      $('toolchain-status-mini').textContent = 'GCC · G++ · JDK Online';

      if (tc.c?.version) {
        const shortC = formatShortVersion(tc.c.version, 'gcc');
        $('card-ver-c').textContent = shortC;
        $('card-ver-c').title = tc.c.version;
      }
      if (tc.cpp?.version) {
        const shortCpp = formatShortVersion(tc.cpp.version, 'g++');
        $('card-ver-cpp').textContent = shortCpp;
        $('card-ver-cpp').title = tc.cpp.version;
      }
      if (tc.java?.version) {
        $('card-ver-java').textContent = tc.java.version;
        $('card-ver-java').title = tc.java.version;
      }
    } catch {
      pill.classList.add('offline');
      text.textContent = 'Server Offline';
      $('toolchain-status-mini').textContent = 'Backend Offline';
    }
  }

  // -------------------------------------------------------------------
  // Editor Keyboard Ergonomics & Find/Replace
  // -------------------------------------------------------------------
  const PAIRS = { '(': ')', '[': ']', '{': '}', '"': '"', "'": "'" };

  function handleEditorKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      compileAndRunAllLanguages('auto');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      compileAndRun('auto');
      return;
    }
    if (e.key === 'F9') {
      e.preventDefault();
      compileAndRun('auto');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      $('snippets-modal').classList.remove('hidden');
      renderSnippetsModal();
      $('snippet-name-input').focus();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      $('find-bar').classList.remove('hidden');
      $('find-input').focus();
      updateFindCount();
      return;
    }

    const start = codeTextarea.selectionStart;
    const end = codeTextarea.selectionEnd;
    const val = codeTextarea.value;

    // Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      if (start === end && !e.shiftKey) {
        replaceRange(start, end, '    ', start + 4);
      } else {
        const lineStart = val.lastIndexOf('\n', start - 1) + 1;
        const lineEndRaw = val.indexOf('\n', end);
        const lineEnd = lineEndRaw === -1 ? val.length : lineEndRaw;
        const block = val.slice(lineStart, lineEnd);
        const lines = block.split('\n');
        const updated = lines
          .map((ln) => (e.shiftKey ? ln.replace(/^ {1,4}|\t/, '') : '    ' + ln))
          .join('\n');
        replaceRange(lineStart, lineEnd, updated, lineStart + updated.length);
      }
      return;
    }

    // Enter auto-indent
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = val.lastIndexOf('\n', start - 1) + 1;
      const lineBefore = val.slice(lineStart, start);
      const indent = (lineBefore.match(/^\s*/) || [''])[0];
      const prevChar = val[start - 1];
      const nextChar = val[start];

      if (prevChar === '{' && nextChar === '}') {
        const insert = `\n${indent}    \n${indent}`;
        replaceRange(start, end, insert, start + indent.length + 5);
      } else {
        const extra = prevChar === '{' ? '    ' : '';
        const insert = `\n${indent}${extra}`;
        replaceRange(start, end, insert, start + insert.length);
      }
      return;
    }

    // Auto-close brackets/quotes
    if (PAIRS[e.key] && start === end) {
      e.preventDefault();
      replaceRange(start, end, e.key + PAIRS[e.key], start + 1);
    }
  }

  function replaceRange(start, end, text, newCursor) {
    codeTextarea.setRangeText(text, start, end, 'end');
    codeTextarea.setSelectionRange(newCursor, newCursor);
    renderEditor();
    if (state.language === 'java') updateJavaTabFilename();
  }

  function updateFindCount() {
    const query = $('find-input').value;
    if (!query) {
      $('find-count').textContent = '0 matches';
      return;
    }
    const text = codeTextarea.value;
    let count = 0;
    let idx = 0;
    while ((idx = text.indexOf(query, idx)) !== -1) {
      count++;
      idx += query.length;
    }
    $('find-count').textContent = `${count} match${count === 1 ? '' : 'es'}`;
  }

  // -------------------------------------------------------------------
  // Resizable Split Panes
  // -------------------------------------------------------------------
  function initResizers() {
    const resizerV = $('resizer-v');
    const resizerH = $('resizer-h');
    const workspace = $('workspace-split');
    const editorPane = $('editor-pane');
    const ioPane = $('io-pane');
    const ioTopRow = $('io-top-row');
    const outputPanel = $('output-panel');

    resizerV.addEventListener('mousedown', (e) => {
      e.preventDefault();
      resizerV.classList.add('dragging');
      const rect = workspace.getBoundingClientRect();

      const onMove = (ev) => {
        if (state.stackedLayout) {
          const pct = clamp(((ev.clientY - rect.top) / rect.height) * 100, 22, 78);
          editorPane.style.flex = `0 0 ${pct}%`;
          ioPane.style.flex = `1 1 ${100 - pct}%`;
        } else {
          const pct = clamp(((ev.clientX - rect.left) / rect.width) * 100, 25, 78);
          editorPane.style.flex = `0 0 ${pct}%`;
          ioPane.style.flex = `1 1 ${100 - pct}%`;
        }
      };
      const onUp = () => {
        resizerV.classList.remove('dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });

    resizerH.addEventListener('mousedown', (e) => {
      e.preventDefault();
      resizerH.classList.add('dragging');
      const rect = ioPane.getBoundingClientRect();

      const onMove = (ev) => {
        const pct = clamp(((ev.clientY - rect.top) / rect.height) * 100, 35, 82);
        outputPanel.style.flex = `0 0 ${pct}%`;
        if (ioTopRow) ioTopRow.style.flex = `1 1 ${100 - pct}%`;
      };
      const onUp = () => {
        resizerH.classList.remove('dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    });
  }

  // -------------------------------------------------------------------
  // Utilities & Theme
  // -------------------------------------------------------------------
  function toggleTheme() {
    const html = document.documentElement;
    const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
    html.dataset.theme = next;
    localStorage.setItem(STORAGE_THEME_KEY, next);
  }

  function showToast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function loadJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJsonStorage(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {
      // Ignore quota errors
    }
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  // -------------------------------------------------------------------
  // Stage 1 Hero Preview — Advanced Live Code-Writing Animation
  // -------------------------------------------------------------------
  const HERO_PREVIEW_META = {
    cpp: {
      stdin: 'none',
      compiler: 'g++ -std=c++20 -O2',
      stdout: 'Sum = 15',
      telemetry: '14ms compile · 3ms run'
    },
    c: {
      stdin: 'none',
      compiler: 'gcc -std=c17 -O2',
      stdout: 'Sum = 15',
      telemetry: '11ms compile · 2ms run'
    },
    java: {
      stdin: 'none',
      compiler: 'javac --release 25',
      stdout: 'Sum = 15',
      telemetry: '38ms compile · 19ms run'
    }
  };
  const HERO_LANG_ORDER = ['cpp', 'c', 'java'];
  let heroAnimTimer = null;
  let heroRunId = 0;

  function updateHeroPreview(lang) {
    const runId = ++heroRunId;
    if (heroAnimTimer) {
      clearTimeout(heroAnimTimer);
      heroAnimTimer = null;
    }

    document.querySelectorAll('.preview-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.preview === lang);
    });

    const fullCode = TEMPLATES[lang].hello.code.trim();
    const meta = HERO_PREVIEW_META[lang] || HERO_PREVIEW_META.cpp;

    const codeEl = $('hero-preview-code');
    const gutterEl = $('preview-gutter');
    const progressEl = $('preview-progress-fill');
    const badgeEl = $('preview-stage-badge');
    const outStrip = $('preview-output-strip');
    const stdoutEl = $('preview-stdout-text');
    const stdinEl = $('preview-stdin-code');
    const statusChip = $('preview-status-chip');
    const statusLabel = $('preview-status-label');
    const statusDetail = $('preview-status-detail');

    if (!codeEl) return;

    if (codeEl.parentElement) {
      codeEl.parentElement.scrollTop = 0;
    }
    stdinEl.textContent = meta.stdin;
    outStrip.classList.remove('done');
    stdoutEl.textContent = 'Writing source code…';
    badgeEl.className = 'preview-badge';
    badgeEl.textContent = '● Live Typing';
    statusChip.className = 'preview-io-chip typing';
    statusLabel.textContent = 'typing';
    progressEl.classList.remove('compiling');
    progressEl.style.width = '0%';

    // Respect reduced motion preference
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      codeEl.innerHTML = highlightCode(fullCode);
      gutterEl.textContent = fullCode.split('\n').map((_, idx) => idx + 1).join('\n');
      progressEl.style.width = '100%';
      badgeEl.className = 'preview-badge done';
      badgeEl.textContent = '✓ Stage 2 Preview';
      statusChip.className = 'preview-io-chip success';
      statusLabel.textContent = 'exit 0';
      statusDetail.textContent = meta.telemetry;
      outStrip.classList.add('done');
      stdoutEl.textContent = meta.stdout;
      return;
    }

    let pos = 0;
    const total = fullCode.length;

    const stepType = () => {
      if (runId !== heroRunId) return;

      // Advance smoothly in small natural chunks (1–3 chars, faster across indentation)
      const ch = fullCode[pos] || '';
      let step = 2;
      if (ch === ' ' && fullCode[pos + 1] === ' ') step = 4;
      else if (ch === '\n') step = 1;
      pos = Math.min(total, pos + step);

      const slice = fullCode.slice(0, pos);
      const lineCount = slice.split('\n').length;
      codeEl.innerHTML = highlightCode(slice) + '<span class="preview-cursor"></span>';
      gutterEl.textContent = Array.from({ length: lineCount }, (_, idx) => idx + 1).join('\n');

      // Keep bottom of preview scrolled into view as code grows
      const editorBody = codeEl.parentElement;
      if (editorBody) {
        editorBody.scrollTop = editorBody.scrollHeight;
      }

      const pct = Math.round((pos / total) * 100);
      progressEl.style.width = `${pct}%`;
      statusDetail.textContent = `Ln ${lineCount} · ${pos}/${total} chars`;

      if (pos < total) {
        const delay = ch === '\n' ? 55 : (ch === ';' || ch === '{' || ch === '}' ? 42 : 20);
        heroAnimTimer = setTimeout(stepType, delay);
      } else {
        // Phase 2: Compiling animation
        badgeEl.className = 'preview-badge compiling';
        badgeEl.textContent = '◐ Compiling…';
        statusChip.className = 'preview-io-chip compiling';
        statusLabel.textContent = 'build';
        statusDetail.textContent = meta.compiler;
        progressEl.classList.add('compiling');
        stdoutEl.textContent = `Running ${meta.compiler}…`;

        heroAnimTimer = setTimeout(() => {
          if (runId !== heroRunId) return;
          // Phase 3: Execution complete
          progressEl.classList.remove('compiling');
          progressEl.style.width = '100%';
          badgeEl.className = 'preview-badge done';
          badgeEl.textContent = '✓ Executed';
          statusChip.className = 'preview-io-chip success';
          statusLabel.textContent = 'exit 0';
          statusDetail.textContent = meta.telemetry;
          outStrip.classList.add('done');
          stdoutEl.textContent = meta.stdout;
          codeEl.innerHTML = highlightCode(fullCode) + '<span class="preview-cursor"></span>';

          // Cycle to next language when on Stage 1
          heroAnimTimer = setTimeout(() => {
            if (runId !== heroRunId) return;
            if (state.stage === 'landing') {
              const nextLang = HERO_LANG_ORDER[(HERO_LANG_ORDER.indexOf(lang) + 1) % HERO_LANG_ORDER.length];
              updateHeroPreview(nextLang);
            }
          }, 3000);
        }, 700);
      }
    };

    stepType();
  }

  // -------------------------------------------------------------------
  // Event Wiring & Bootstrap
  // -------------------------------------------------------------------
  function initEvents() {
    // Theme
    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.dataset.theme = savedTheme;
    }
    $('landing-theme-btn').addEventListener('click', toggleTheme);
    $('ide-theme-btn').addEventListener('click', toggleTheme);

    // Stage 1 -> Stage 2 navigation
    $('hero-open-studio-btn').addEventListener('click', () => switchStage('workbench'));
    $('cta-start-cpp').addEventListener('click', () => {
      setLanguage('cpp', 'hello');
      switchStage('workbench');
    });
    $('cta-run-all').addEventListener('click', () => {
      stdinTextarea.value = '5\n1 2 3 4 5\n';
      setLanguage('all');
      switchStage('workbench');
      setTimeout(() => compileAndRunAllLanguages(), 220);
    });
    $('back-to-landing-btn').addEventListener('click', () => switchStage('landing'));

    // Hero preview tabs
    document.querySelectorAll('.preview-tab').forEach((tab) => {
      tab.addEventListener('click', () => updateHeroPreview(tab.dataset.preview));
    });

    // Stage 1 language cards & template pills
    document.querySelectorAll('.launch-lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLanguage(btn.dataset.lang, 'hello');
        switchStage('workbench');
      });
    });
    document.querySelectorAll('.tpl-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        setLanguage(pill.dataset.lang, pill.dataset.tpl);
        switchStage('workbench');
      });
    });

    // Stage 2 topbar controls
    document.querySelectorAll('.lang-seg').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state.multiMode) {
          state.buffers[state.language] = codeTextarea.value;
        }
        setLanguage(btn.dataset.lang, 'hello', true);
      });
    });

    const editorLangSelect = $('editor-lang-select');
    if (editorLangSelect) {
      editorLangSelect.addEventListener('change', () => {
        if (!state.multiMode) {
          state.buffers[state.language] = codeTextarea.value;
        }
        setLanguage(editorLangSelect.value, 'hello', true);
      });
    }

    document.querySelectorAll('[data-phase-tab]').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        state.activePhase = tabBtn.dataset.phaseTab;
        document.querySelectorAll('[data-phase-tab]').forEach((t) => {
          const isAct = t === tabBtn;
          t.classList.toggle('active', isAct);
          t.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        renderCompilerPhases();
      });
    });

    $('toggle-expand-io-btn')?.addEventListener('click', () => {
      state.ioExpanded = !state.ioExpanded;
      const split = $('workspace-split');
      const btn = $('toggle-expand-io-btn');
      if (split) split.classList.toggle('io-expanded', state.ioExpanded);
      if (btn) {
        btn.classList.toggle('active', state.ioExpanded);
        btn.textContent = state.ioExpanded ? 'Restore' : 'Expand';
      }
    });

    ['c', 'cpp', 'java'].forEach((l) => {
      const el = $(`multi-code-${l}`);
      if (el) {
        el.addEventListener('input', () => {
          state.buffers[l] = el.value;
        });
      }
    });
    document.querySelectorAll('.multi-focus-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        setLanguage(btn.dataset.focusLang, 'hello', true);
      });
    });

    templateSelect.addEventListener('change', () => {
      if (templateSelect.value) {
        applyTemplate(state.language, templateSelect.value);
        templateSelect.value = '';
      }
    });

    $('run-btn').addEventListener('click', () => compileAndRun('auto'));
    $('run-all-btn').addEventListener('click', () => compileAndRunAllLanguages());

    $('layout-toggle-btn').addEventListener('click', () => {
      state.stackedLayout = !state.stackedLayout;
      $('workspace-split').classList.toggle('stacked', state.stackedLayout);
      $('editor-pane').style.flex = '';
      $('io-pane').style.flex = '';
    });

    // Editor events + Bidirectional Click-to-Highlight + Escape to clear
    codeTextarea.addEventListener('input', () => {
      state.buffers[state.language] = codeTextarea.value;
      state.diagnostics = [];
      clearActiveSourceSpan();
      renderEditor();
      if (state.language === 'java') updateJavaTabFilename();
      if (state.outputTab === 'phases') renderCompilerPhases();
      if (state.outputTab === 'symbols') renderSymbolTableDrawer();
    });
    codeTextarea.addEventListener('scroll', syncScroll);
    codeTextarea.addEventListener('click', () => {
      updateGutterAndCursor();
      handleEditorSourceClick();
    });
    codeTextarea.addEventListener('keyup', updateGutterAndCursor);
    codeTextarea.addEventListener('keydown', handleEditorKeydown);

    $('clear-trace-btn')?.addEventListener('click', clearActiveSourceSpan);
    $('phases-stage-body')?.addEventListener('click', (e) => {
      if (!e.target.closest('[data-trace-id]') && !e.target.closest('button')) {
        clearActiveSourceSpan();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.activeSourceSpan) {
        clearActiveSourceSpan();
      }
    });

    // Editor toolbar
    $('wrap-toggle-btn').addEventListener('click', () => {
      state.wordWrap = !state.wordWrap;
      editorContainer.classList.toggle('wrap', state.wordWrap);
      $('wrap-toggle-btn').textContent = state.wordWrap ? 'Wrap: On' : 'Wrap: Off';
    });
    $('font-inc-btn').addEventListener('click', () => {
      state.fontSize = clamp(state.fontSize + 1, 11, 22);
      document.documentElement.style.setProperty('--editor-font-size', `${state.fontSize}px`);
      document.documentElement.style.setProperty('--editor-line-height', `${Math.round(state.fontSize * 1.57)}px`);
      updateGutterAndCursor();
    });
    $('font-dec-btn').addEventListener('click', () => {
      state.fontSize = clamp(state.fontSize - 1, 11, 22);
      document.documentElement.style.setProperty('--editor-font-size', `${state.fontSize}px`);
      document.documentElement.style.setProperty('--editor-line-height', `${Math.round(state.fontSize * 1.57)}px`);
      updateGutterAndCursor();
    });
    $('copy-code-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText(codeTextarea.value);
      showToast('Code copied to clipboard');
    });
    $('reset-code-btn').addEventListener('click', () => {
      applyTemplate(state.language, 'hello');
      showToast('Reset to starter template');
    });

    // Find & Replace
    $('find-toggle-btn').addEventListener('click', () => {
      $('find-bar').classList.toggle('hidden');
      if (!$('find-bar').classList.contains('hidden')) $('find-input').focus();
    });
    $('find-close-btn').addEventListener('click', () => $('find-bar').classList.add('hidden'));
    $('find-input').addEventListener('input', updateFindCount);
    $('find-next-btn').addEventListener('click', () => {
      const q = $('find-input').value;
      if (!q) return;
      const pos = codeTextarea.selectionEnd || 0;
      let idx = codeTextarea.value.indexOf(q, pos);
      if (idx === -1) idx = codeTextarea.value.indexOf(q, 0);
      if (idx !== -1) {
        codeTextarea.focus();
        codeTextarea.setSelectionRange(idx, idx + q.length);
        updateGutterAndCursor();
      }
    });
    $('replace-one-btn').addEventListener('click', () => {
      const q = $('find-input').value;
      const r = $('replace-input').value;
      if (!q) return;
      const sel = codeTextarea.value.slice(codeTextarea.selectionStart, codeTextarea.selectionEnd);
      if (sel === q) {
        replaceRange(codeTextarea.selectionStart, codeTextarea.selectionEnd, r, codeTextarea.selectionStart + r.length);
      } else {
        $('find-next-btn').click();
      }
      updateFindCount();
    });
    $('replace-all-btn').addEventListener('click', () => {
      const q = $('find-input').value;
      const r = $('replace-input').value;
      if (!q) return;
      codeTextarea.value = codeTextarea.value.split(q).join(r);
      renderEditor();
      updateFindCount();
    });

    // Output tabs
    document.querySelectorAll('[data-output-tab]').forEach((b) => {
      b.addEventListener('click', () => switchOutputTab(b.dataset.outputTab));
    });

    $('clear-stdin-btn').addEventListener('click', () => (stdinTextarea.value = ''));

    // Output tools
    $('copy-output-btn').addEventListener('click', () => {
      const txt = $('console-stdout').textContent || $('console-stderr').textContent || '';
      navigator.clipboard?.writeText(txt);
      showToast('Output copied');
    });
    $('download-output-btn').addEventListener('click', () => {
      const txt = $('console-stdout').textContent || $('console-stderr').textContent || '';
      const blob = new Blob([txt], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'output.txt';
      a.click();
    });
    $('clear-output-btn').addEventListener('click', () => {
      $('console-stdout').textContent = '';
      $('console-stdout').classList.add('hidden');
      $('console-stderr-wrap').classList.add('hidden');
      $('console-empty').classList.remove('hidden');
      setStatusBadge('READY', 'status-idle');
    });

    // File Upload / Download
    $('upload-file-btn').addEventListener('click', () => $('file-upload-input').click());
    $('file-upload-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const name = file.name.toLowerCase();
      if (name.endsWith('.c')) setLanguage('c', 'hello', true);
      else if (name.endsWith('.java')) setLanguage('java', 'hello', true);
      else setLanguage('cpp', 'hello', true);
      codeTextarea.value = text;
      $('editor-filename').textContent = file.name;
      renderEditor();
      showToast(`Loaded ${file.name}`);
      e.target.value = '';
    });

    $('download-code-btn').addEventListener('click', () => {
      const blob = new Blob([codeTextarea.value], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = $('editor-filename').textContent || LANG_CONFIG[state.language].filename;
      a.click();
    });

    // Snippets Modal
    $('save-snippet-btn').addEventListener('click', () => {
      $('snippets-modal').classList.remove('hidden');
      renderSnippetsModal();
      $('snippet-name-input').focus();
    });
    $('snippets-drawer-btn').addEventListener('click', () => {
      $('snippets-modal').classList.remove('hidden');
      renderSnippetsModal();
    });
    $('close-snippets-modal').addEventListener('click', () => $('snippets-modal').classList.add('hidden'));
    $('snippets-modal').addEventListener('click', (e) => {
      if (e.target === $('snippets-modal')) $('snippets-modal').classList.add('hidden');
    });
    $('confirm-save-snippet-btn').addEventListener('click', () => saveCurrentSnippet());

    // History
    $('clear-history-btn').addEventListener('click', () => {
      state.history = [];
      saveJsonStorage(STORAGE_HISTORY_KEY, []);
      renderRunHistory();
    });

    // Browser hash navigation support
    window.addEventListener('hashchange', () => {
      if (window.location.hash === '#studio' && state.stage !== 'workbench') {
        switchStage('workbench');
      } else if ((window.location.hash === '#home' || !window.location.hash) && state.stage !== 'landing') {
        switchStage('landing');
      }
    });
  }

  function boot() {
    initEvents();
    initResizers();
    setLanguage('cpp', 'hello');
    renderCompilerPhases();
    renderSymbolTableDrawer();
    updateHeroPreview('cpp');
    renderRunHistory();
    renderLandingSavedSnippets();
    checkBackendHealth();

    if (window.location.hash === '#studio') {
      switchStage('workbench');
    }
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
