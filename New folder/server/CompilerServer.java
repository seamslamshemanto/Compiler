import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * PolyCompile Studio Backend Server
 * Zero-dependency Java 25 HTTP server for compiling and executing C, C++, and Java programs.
 */
public class CompilerServer {

    private static final int DEFAULT_PORT = 8080;
    private static final int MAX_OUTPUT_BYTES = 512 * 1024;
    private static final int MAX_REQUEST_BYTES = 2 * 1024 * 1024;
    private static final int DEFAULT_TIMEOUT_MS = 5000;
    private static final int MAX_TIMEOUT_MS = 15000;

    private static final Set<String> ALLOWED_C_STDS = Set.of("c89", "c99", "c11", "c17", "c23", "gnu11", "gnu17", "gnu23");
    private static final Set<String> ALLOWED_CPP_STDS = Set.of("c++11", "c++14", "c++17", "c++20", "c++23", "gnu++17", "gnu++20", "gnu++23");
    private static final Set<String> ALLOWED_OPT = Set.of("-O0", "-O1", "-O2", "-O3", "-Os", "-Ofast");
    private static final Pattern DIAGNOSTIC_PATTERN = Pattern.compile(
            "^([^:\\r\\n]+):(\\d+):(?:(\\d+):)?\\s*(fatal error|error|warning|note):\\s*(.+)$",
            Pattern.MULTILINE
    );

    private static Path webRoot;
    private static Map<String, Object> cachedToolchain;

    public static void main(String[] args) throws Exception {
        int port = DEFAULT_PORT;
        if (args.length > 0) {
            try {
                port = Integer.parseInt(args[0]);
            } catch (NumberFormatException ignored) {
            }
        }
        String envPort = System.getenv("PORT");
        if (envPort != null && !envPort.isBlank()) {
            try {
                port = Integer.parseInt(envPort.trim());
            } catch (NumberFormatException ignored) {
            }
        }

        webRoot = resolveWebRoot();
        cachedToolchain = detectToolchains();

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 64);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());

        server.createContext("/api/health", CompilerServer::handleHealth);
        server.createContext("/api/compile", CompilerServer::handleCompile);
        server.createContext("/", CompilerServer::handleStatic);

        server.start();
        System.out.println("PolyCompile Studio Server listening on http://127.0.0.1:" + port);
        System.out.println("Serving web assets from: " + webRoot.toAbsolutePath());
    }

    private static Path resolveWebRoot() {
        Path cwdWeb = Paths.get("web");
        if (Files.isDirectory(cwdWeb)) {
            return cwdWeb;
        }
        Path parentWeb = Paths.get("..", "web");
        if (Files.isDirectory(parentWeb)) {
            return parentWeb.normalize();
        }
        return Paths.get("d:\\New folder\\web");
    }

    private static void handleHealth(HttpExchange exchange) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendCorsPreflight(exchange);
            return;
        }
        if (!"GET".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, Map.of("error", "Method not allowed"));
            return;
        }
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", "ok");
        payload.put("os", System.getProperty("os.name") + " (" + System.getProperty("os.arch") + ")");
        payload.put("toolchains", cachedToolchain);
        sendJson(exchange, 200, payload);
    }

    private static void handleCompile(HttpExchange exchange) throws IOException {
        if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendCorsPreflight(exchange);
            return;
        }
        if (!"POST".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendJson(exchange, 405, Map.of("error", "Method not allowed"));
            return;
        }

        try {
            byte[] rawBody = readLimitedBytes(exchange.getRequestBody(), MAX_REQUEST_BYTES);
            String bodyText = new String(rawBody, StandardCharsets.UTF_8);
            Object parsed = Json.parse(bodyText);
            if (!(parsed instanceof Map<?, ?> rawReq)) {
                sendJson(exchange, 400, Map.of("error", "Invalid JSON object payload"));
                return;
            }

            @SuppressWarnings("unchecked")
            Map<String, Object> req = (Map<String, Object>) rawReq;

            String language = asString(req.get("language"), "cpp").toLowerCase().trim();
            String code = asString(req.get("code"), "");
            String stdin = asString(req.get("stdin"), "");
            String std = asString(req.get("std"), "");
            String optLevel = asString(req.get("optLevel"), "-O2");
            String customFlags = asString(req.get("flags"), "");
            String runtimeArgs = asString(req.get("args"), "");
            boolean warningsAll = asBoolean(req.get("warnings"), true);
            boolean warningsAsErrors = asBoolean(req.get("werror"), false);
            boolean includePhases = asBoolean(req.get("includePhases"), true);
            int timeoutMs = clamp(asInt(req.get("timeoutMs"), DEFAULT_TIMEOUT_MS), 500, MAX_TIMEOUT_MS);

            if (code.isBlank()) {
                sendJson(exchange, 400, Map.of("error", "Source code cannot be empty"));
                return;
            }
            if (!Set.of("c", "cpp", "java").contains(language)) {
                sendJson(exchange, 400, Map.of("error", "Unsupported language: " + language));
                return;
            }

            List<Map<String, String>> testCases = extractTestCases(req.get("testCases"));
            Map<String, Object> result = executeCompileAndRun(
                    language, code, stdin, std, optLevel, customFlags, runtimeArgs,
                    warningsAll, warningsAsErrors, includePhases, timeoutMs, testCases
            );
            sendJson(exchange, 200, result);
        } catch (IllegalArgumentException e) {
            sendJson(exchange, 400, Map.of("error", e.getMessage()));
        } catch (Exception e) {
            sendJson(exchange, 500, Map.of("error", "Internal compiler server error: " + e.getMessage()));
        }
    }

    private static Map<String, Object> executeCompileAndRun(
            String language,
            String code,
            String stdin,
            String std,
            String optLevel,
            String customFlags,
            String runtimeArgs,
            boolean warningsAll,
            boolean warningsAsErrors,
            boolean includePhases,
            int timeoutMs,
            List<Map<String, String>> testCases
    ) throws Exception {
        Path tempDir = Files.createTempDirectory("polycompile-" + UUID.randomUUID().toString().substring(0, 8));
        try {
            String sourceFileName;
            String mainClass = "Main";
            List<String> compileCmd = new ArrayList<>();
            List<String> runCmd = new ArrayList<>();
            Path artifactPath;

            List<String> parsedCustomFlags = parseSafeArgs(customFlags, true);
            List<String> parsedRuntimeArgs = parseSafeArgs(runtimeArgs, false);

            if ("c".equals(language)) {
                sourceFileName = "main.c";
                Path src = tempDir.resolve(sourceFileName);
                Files.writeString(src, code, StandardCharsets.UTF_8);
                artifactPath = tempDir.resolve("program.exe");

                compileCmd.add("gcc");
                compileCmd.add(sourceFileName);
                if (!std.isBlank() && ALLOWED_C_STDS.contains(std.toLowerCase())) {
                    compileCmd.add("-std=" + std.toLowerCase());
                } else {
                    compileCmd.add("-std=c17");
                }
                compileCmd.add(ALLOWED_OPT.contains(optLevel) ? optLevel : "-O2");
                if (warningsAll) {
                    compileCmd.add("-Wall");
                    compileCmd.add("-Wextra");
                }
                if (warningsAsErrors) {
                    compileCmd.add("-Werror");
                }
                compileCmd.addAll(parsedCustomFlags);
                compileCmd.add("-o");
                compileCmd.add("program.exe");

                runCmd.add(artifactPath.toAbsolutePath().toString());
                runCmd.addAll(parsedRuntimeArgs);
            } else if ("cpp".equals(language)) {
                sourceFileName = "main.cpp";
                Path src = tempDir.resolve(sourceFileName);
                Files.writeString(src, code, StandardCharsets.UTF_8);
                artifactPath = tempDir.resolve("program.exe");

                compileCmd.add("g++");
                compileCmd.add(sourceFileName);
                if (!std.isBlank() && ALLOWED_CPP_STDS.contains(std.toLowerCase())) {
                    compileCmd.add("-std=" + std.toLowerCase());
                } else {
                    compileCmd.add("-std=c++20");
                }
                compileCmd.add(ALLOWED_OPT.contains(optLevel) ? optLevel : "-O2");
                if (warningsAll) {
                    compileCmd.add("-Wall");
                    compileCmd.add("-Wextra");
                }
                if (warningsAsErrors) {
                    compileCmd.add("-Werror");
                }
                compileCmd.addAll(parsedCustomFlags);
                compileCmd.add("-o");
                compileCmd.add("program.exe");

                runCmd.add(artifactPath.toAbsolutePath().toString());
                runCmd.addAll(parsedRuntimeArgs);
            } else {
                mainClass = detectJavaMainClass(code);
                sourceFileName = mainClass + ".java";
                Path src = tempDir.resolve(sourceFileName);
                Files.writeString(src, code, StandardCharsets.UTF_8);
                artifactPath = tempDir.resolve(mainClass + ".class");

                compileCmd.add("javac");
                compileCmd.add("-g");
                compileCmd.add("-encoding");
                compileCmd.add("UTF-8");
                if ("21".equals(std) || "17".equals(std) || "25".equals(std)) {
                    compileCmd.add("--release");
                    compileCmd.add(std);
                }
                if (warningsAll) {
                    compileCmd.add("-Xlint:all");
                }
                if (warningsAsErrors) {
                    compileCmd.add("-Werror");
                }
                compileCmd.addAll(parsedCustomFlags);
                compileCmd.add(sourceFileName);

                runCmd.add("java");
                runCmd.add("-Dfile.encoding=UTF-8");
                runCmd.add("-cp");
                runCmd.add(".");
                runCmd.add(mainClass);
                runCmd.addAll(parsedRuntimeArgs);
            }

            // Step 1: Compile
            ProcessResult compileRes = runProcess(compileCmd, tempDir, "", 15000);
            String combinedCompileErr = combineStreams(compileRes.stderr, compileRes.stdout);
            List<Map<String, Object>> diagnostics = parseDiagnostics(combinedCompileErr);

            long artifactBytes = 0;
            if (Files.exists(artifactPath)) {
                artifactBytes = Files.size(artifactPath);
            } else if ("java".equals(language)) {
                try (var stream = Files.list(tempDir)) {
                    artifactBytes = stream
                            .filter(p -> p.toString().endsWith(".class"))
                            .mapToLong(p -> {
                                try { return Files.size(p); } catch (IOException e) { return 0L; }
                            })
                            .sum();
                }
            }

            Map<String, Object> response = new LinkedHashMap<>();
            response.put("language", language);
            response.put("sourceFile", sourceFileName);
            response.put("compileCommand", String.join(" ", compileCmd));
            response.put("runCommand", String.join(" ", runCmd));
            response.put("compileSuccess", compileRes.exitCode == 0 && !compileRes.timedOut);
            response.put("compileExitCode", compileRes.exitCode);
            response.put("compileTimeMs", compileRes.durationMs);
            response.put("compileOutput", combinedCompileErr);
            response.put("diagnostics", diagnostics);
            response.put("artifactBytes", artifactBytes);

            if (compileRes.exitCode != 0 || compileRes.timedOut) {
                response.put("status", compileRes.timedOut ? "COMPILE_TIMEOUT" : "COMPILE_ERROR");
                response.put("stdout", "");
                response.put("stderr", combinedCompileErr);
                response.put("runTimeMs", 0L);
                response.put("exitCode", compileRes.exitCode);
                response.put("timedOut", compileRes.timedOut);
                response.put("testResults", List.of());
                response.put("compilerArtifacts", Map.of());
                return response;
            }

            if (includePhases) {
                response.put("compilerArtifacts", collectCompilerArtifacts(
                        language, tempDir, sourceFileName, mainClass, std, optLevel, parsedCustomFlags
                ));
            } else {
                response.put("compilerArtifacts", Map.of());
            }

            // Step 2: Execute (single stdin or batch test cases)
            if (testCases.isEmpty()) {
                ProcessResult runRes = runProcess(runCmd, tempDir, stdin, timeoutMs);
                String status = runRes.timedOut ? "TLE" : (runRes.exitCode == 0 ? "SUCCESS" : "RUNTIME_ERROR");
                response.put("status", status);
                response.put("stdout", runRes.stdout);
                response.put("stderr", runRes.stderr);
                response.put("runTimeMs", runRes.durationMs);
                response.put("exitCode", runRes.exitCode);
                response.put("timedOut", runRes.timedOut);
                response.put("truncated", runRes.truncated);
                response.put("testResults", List.of());
            } else {
                List<Map<String, Object>> testResults = new ArrayList<>();
                long totalRunMs = 0;
                int passedCount = 0;
                String firstStdout = "";
                String firstStderr = "";
                int lastExitCode = 0;
                boolean anyTimedOut = false;

                for (int i = 0; i < testCases.size(); i++) {
                    Map<String, String> tc = testCases.get(i);
                    String tcName = tc.getOrDefault("name", "Test #" + (i + 1));
                    String tcInput = tc.getOrDefault("input", "");
                    String tcExpected = tc.getOrDefault("expected", "");

                    ProcessResult runRes = runProcess(runCmd, tempDir, tcInput, timeoutMs);
                    totalRunMs += runRes.durationMs;
                    if (i == 0) {
                        firstStdout = runRes.stdout;
                        firstStderr = runRes.stderr;
                    }
                    lastExitCode = runRes.exitCode;
                    anyTimedOut = anyTimedOut || runRes.timedOut;

                    boolean hasExpected = !tcExpected.isEmpty();
                    boolean passed = !runRes.timedOut && runRes.exitCode == 0
                            && (!hasExpected || normalizeOutput(runRes.stdout).equals(normalizeOutput(tcExpected)));
                    if (passed) {
                        passedCount++;
                    }

                    Map<String, Object> tr = new LinkedHashMap<>();
                    tr.put("index", i);
                    tr.put("name", tcName);
                    tr.put("input", tcInput);
                    tr.put("expected", tcExpected);
                    tr.put("actual", runRes.stdout);
                    tr.put("stderr", runRes.stderr);
                    tr.put("exitCode", runRes.exitCode);
                    tr.put("runTimeMs", runRes.durationMs);
                    tr.put("timedOut", runRes.timedOut);
                    tr.put("passed", passed);
                    tr.put("status", runRes.timedOut ? "TLE" : (runRes.exitCode != 0 ? "RE" : (passed ? "PASS" : "FAIL")));
                    testResults.add(tr);
                }

                response.put("status", anyTimedOut ? "TLE" : (passedCount == testCases.size() ? "SUCCESS" : "TESTS_FAILED"));
                response.put("stdout", firstStdout);
                response.put("stderr", firstStderr);
                response.put("runTimeMs", totalRunMs);
                response.put("exitCode", lastExitCode);
                response.put("timedOut", anyTimedOut);
                response.put("passedCount", passedCount);
                response.put("totalCount", testCases.size());
                response.put("testResults", testResults);
            }

            return response;
        } finally {
            deleteDirectoryQuietly(tempDir);
        }
    }

    private static Map<String, Object> collectCompilerArtifacts(
            String language,
            Path tempDir,
            String sourceFileName,
            String mainClass,
            String std,
            String optLevel,
            List<String> parsedCustomFlags
    ) {
        Map<String, Object> artifacts = new LinkedHashMap<>();
        try {
            if ("c".equals(language) || "cpp".equals(language)) {
                String bin = "c".equals(language) ? "gcc" : "g++";
                String stdFlag = "c".equals(language)
                        ? ("-std=" + (!std.isBlank() && ALLOWED_C_STDS.contains(std.toLowerCase()) ? std.toLowerCase() : "c17"))
                        : ("-std=" + (!std.isBlank() && ALLOWED_CPP_STDS.contains(std.toLowerCase()) ? std.toLowerCase() : "c++20"));
                String optFlag = ALLOWED_OPT.contains(optLevel) ? optLevel : "-O2";

                // Generate GCC GIMPLE IR and Optimized IR
                List<String> irCmd = new ArrayList<>();
                irCmd.add(bin);
                irCmd.add("-c");
                irCmd.add(stdFlag);
                irCmd.add(optFlag);
                irCmd.add("-fdump-tree-gimple");
                irCmd.add("-fdump-tree-optimized");
                irCmd.addAll(parsedCustomFlags);
                irCmd.add(sourceFileName);
                irCmd.add("-o");
                irCmd.add("ir_obj.o");
                runProcess(irCmd, tempDir, "", 6000);

                // Generate x86-64 Intel Assembly with DWARF .loc directives
                List<String> asmCmd = new ArrayList<>();
                asmCmd.add(bin);
                asmCmd.add("-S");
                asmCmd.add("-g");
                asmCmd.add("-masm=intel");
                asmCmd.add(stdFlag);
                asmCmd.add(optFlag);
                asmCmd.addAll(parsedCustomFlags);
                asmCmd.add(sourceFileName);
                asmCmd.add("-o");
                asmCmd.add("target.s");
                runProcess(asmCmd, tempDir, "", 6000);

                String gimple = readMatchingFileLimited(tempDir, ".gimple", 48 * 1024);
                String optimized = readMatchingFileLimited(tempDir, ".optimized", 48 * 1024);
                Path asmPath = tempDir.resolve("target.s");
                String asm = Files.exists(asmPath) ? readFileLimited(asmPath, 48 * 1024) : "";

                artifacts.put("intermediateIr", gimple);
                artifacts.put("optimizedIr", optimized);
                artifacts.put("targetCode", asm);
                artifacts.put("targetKind", "x86-64 Assembly (" + bin + " -S -g -masm=intel " + optFlag + ")");
            } else {
                ProcessResult javapRes = runProcess(List.of("javap", "-c", "-p", "-l", mainClass), tempDir, "", 6000);
                String bytecode = limitText(javapRes.stdout, 48 * 1024);
                artifacts.put("intermediateIr", "");
                artifacts.put("optimizedIr", "");
                artifacts.put("targetCode", bytecode);
                artifacts.put("targetKind", "JVM Bytecode (javap -c -p -l " + mainClass + ")");
            }
        } catch (Exception ignored) {
        }
        return artifacts;
    }

    private static String readMatchingFileLimited(Path dir, String suffix, int maxBytes) throws IOException {
        try (var stream = Files.list(dir)) {
            Path found = stream
                    .filter(p -> p.getFileName().toString().endsWith(suffix))
                    .findFirst()
                    .orElse(null);
            return found != null ? readFileLimited(found, maxBytes) : "";
        }
    }

    private static String readFileLimited(Path file, int maxBytes) throws IOException {
        byte[] bytes = Files.readAllBytes(file);
        String text = new String(bytes, StandardCharsets.UTF_8);
        return limitText(text, maxBytes);
    }

    private static String limitText(String text, int maxBytes) {
        if (text == null) return "";
        if (text.length() <= maxBytes) return text;
        return text.substring(0, maxBytes) + "\n\n... [Truncated for display at 48 KB]";
    }

    private static String normalizeOutput(String s) {
        if (s == null) return "";
        String norm = s.replace("\r\n", "\n");
        String[] lines = norm.split("\n", -1);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < lines.length; i++) {
            if (i > 0) sb.append('\n');
            sb.append(lines[i].replaceAll("\\s+$", ""));
        }
        return sb.toString().replaceAll("\\n+$", "");
    }

    private static String detectJavaMainClass(String code) {
        String stripped = stripCommentsAndStrings(code);
        Matcher publicClassMatcher = Pattern.compile("\\bpublic\\s+(?:final\\s+|abstract\\s+)?class\\s+([A-Za-z_$][A-Za-z0-9_$]*)").matcher(stripped);
        if (publicClassMatcher.find()) {
            return publicClassMatcher.group(1);
        }
        Matcher classMatcher = Pattern.compile("\\bclass\\s+([A-Za-z_$][A-Za-z0-9_$]*)").matcher(stripped);
        if (classMatcher.find()) {
            return classMatcher.group(1);
        }
        return "Main";
    }

    private static String stripCommentsAndStrings(String src) {
        StringBuilder out = new StringBuilder(src.length());
        int n = src.length();
        for (int i = 0; i < n; i++) {
            char c = src.charAt(i);
            char next = (i + 1 < n) ? src.charAt(i + 1) : '\0';
            if (c == '/' && next == '/') {
                while (i < n && src.charAt(i) != '\n') i++;
                out.append('\n');
            } else if (c == '/' && next == '*') {
                i += 2;
                while (i + 1 < n && !(src.charAt(i) == '*' && src.charAt(i + 1) == '/')) i++;
                i++;
                out.append(' ');
            } else if (c == '"' || c == '\'') {
                char quote = c;
                out.append(' ');
                i++;
                while (i < n) {
                    char ch = src.charAt(i);
                    if (ch == '\\') {
                        i++;
                    } else if (ch == quote) {
                        break;
                    }
                    i++;
                }
            } else {
                out.append(c);
            }
        }
        return out.toString();
    }

    private static List<String> parseSafeArgs(String raw, boolean isCompilerFlags) {
        List<String> args = new ArrayList<>();
        if (raw == null || raw.isBlank()) return args;

        StringBuilder current = new StringBuilder();
        boolean inQuotes = false;
        char quoteChar = 0;

        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (inQuotes) {
                if (c == quoteChar) {
                    inQuotes = false;
                } else {
                    current.append(c);
                }
            } else if (c == '"' || c == '\'') {
                inQuotes = true;
                quoteChar = c;
            } else if (Character.isWhitespace(c)) {
                if (!current.isEmpty()) {
                    addValidatedArg(args, current.toString(), isCompilerFlags);
                    current.setLength(0);
                }
            } else {
                current.append(c);
            }
        }
        if (!current.isEmpty()) {
            addValidatedArg(args, current.toString(), isCompilerFlags);
        }
        return args;
    }

    private static void addValidatedArg(List<String> args, String token, boolean isCompilerFlags) {
        if (isCompilerFlags) {
            if (token.startsWith("@") || token.equals("-o") || token.startsWith("-o") || token.contains("..") || token.contains("/") || token.contains("\\")) {
                return;
            }
        }
        args.add(token);
    }

    private static List<Map<String, Object>> parseDiagnostics(String text) {
        List<Map<String, Object>> list = new ArrayList<>();
        if (text == null || text.isBlank()) return list;
        Matcher m = DIAGNOSTIC_PATTERN.matcher(text);
        while (m.find() && list.size() < 100) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("file", m.group(1).trim());
            item.put("line", Integer.parseInt(m.group(2)));
            item.put("column", m.group(3) != null ? Integer.parseInt(m.group(3)) : 1);
            item.put("severity", m.group(4).trim());
            item.put("message", m.group(5).trim());
            list.add(item);
        }
        return list;
    }

    private static String combineStreams(String stderr, String stdout) {
        if (stderr == null || stderr.isBlank()) return stdout == null ? "" : stdout;
        if (stdout == null || stdout.isBlank()) return stderr;
        return stderr + "\n" + stdout;
    }

    private static ProcessResult runProcess(List<String> command, Path workDir, String stdin, int timeoutMs) throws Exception {
        long startNs = System.nanoTime();
        ProcessBuilder pb = new ProcessBuilder(command);
        pb.directory(workDir.toFile());
        Process process = pb.start();

        // Feed stdin asynchronously so writing large stdin doesn't block stream reading
        CompletableFuture<Void> stdinFuture = CompletableFuture.runAsync(() -> {
            try (OutputStream os = process.getOutputStream()) {
                if (stdin != null && !stdin.isEmpty()) {
                    os.write(stdin.getBytes(StandardCharsets.UTF_8));
                }
                os.flush();
            } catch (IOException ignored) {
            }
        });

        CompletableFuture<StreamCapture> stdoutFuture = CompletableFuture.supplyAsync(() -> readStreamLimited(process.getInputStream()));
        CompletableFuture<StreamCapture> stderrFuture = CompletableFuture.supplyAsync(() -> readStreamLimited(process.getErrorStream()));

        boolean finished = process.waitFor(timeoutMs, TimeUnit.MILLISECONDS);
        boolean timedOut = false;
        int exitCode;

        if (!finished) {
            timedOut = true;
            process.descendants().forEach(ProcessHandle::destroyForcibly);
            process.destroyForcibly();
            process.waitFor(1000, TimeUnit.MILLISECONDS);
            exitCode = -1;
        } else {
            exitCode = process.exitValue();
        }

        stdinFuture.complete(null);
        StreamCapture outCap = stdoutFuture.get(2, TimeUnit.SECONDS);
        StreamCapture errCap = stderrFuture.get(2, TimeUnit.SECONDS);
        long durationMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);

        return new ProcessResult(
                exitCode,
                outCap.text,
                errCap.text,
                durationMs,
                timedOut,
                outCap.truncated || errCap.truncated
        );
    }

    private static StreamCapture readStreamLimited(InputStream is) {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int total = 0;
        boolean truncated = false;
        try (is) {
            int n;
            while ((n = is.read(buffer)) != -1) {
                int remaining = MAX_OUTPUT_BYTES - total;
                if (remaining > 0) {
                    int toWrite = Math.min(n, remaining);
                    baos.write(buffer, 0, toWrite);
                    total += toWrite;
                }
                if (n > remaining) {
                    truncated = true;
                }
            }
        } catch (IOException ignored) {
        }
        String text = baos.toString(StandardCharsets.UTF_8);
        if (truncated) {
            text += "\n... [Output truncated at 512 KB]";
        }
        return new StreamCapture(text, truncated);
    }

    private static Map<String, Object> detectToolchains() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("c", probeVersion("gcc", "--version"));
        map.put("cpp", probeVersion("g++", "--version"));
        map.put("java", probeVersion("javac", "-version"));
        return map;
    }

    private static Map<String, Object> probeVersion(String bin, String flag) {
        Map<String, Object> info = new LinkedHashMap<>();
        try {
            ProcessResult res = runProcess(List.of(bin, flag), Paths.get("."), "", 3000);
            String out = combineStreams(res.stdout, res.stderr).trim();
            String firstLine = out.isEmpty() ? "Available" : out.split("\\R")[0].trim();
            info.put("available", res.exitCode == 0);
            info.put("version", firstLine);
        } catch (Exception e) {
            info.put("available", false);
            info.put("version", "Not found");
        }
        return info;
    }

    private static void handleStatic(HttpExchange exchange) throws IOException {
        if (!"GET".equalsIgnoreCase(exchange.getRequestMethod()) && !"HEAD".equalsIgnoreCase(exchange.getRequestMethod())) {
            sendText(exchange, 405, "Method Not Allowed", "text/plain");
            return;
        }
        String rawPath = exchange.getRequestURI().getPath();
        if (rawPath == null || rawPath.equals("/")) {
            rawPath = "/index.html";
        }

        Path resolved = webRoot.resolve(rawPath.substring(1)).normalize();
        if (!resolved.startsWith(webRoot.normalize()) || !Files.isRegularFile(resolved)) {
            resolved = webRoot.resolve("index.html");
            if (!Files.isRegularFile(resolved)) {
                sendText(exchange, 404, "404 Not Found", "text/plain");
                return;
            }
        }

        byte[] content = Files.readAllBytes(resolved);
        Headers headers = exchange.getResponseHeaders();
        headers.set("Content-Type", guessContentType(resolved.getFileName().toString()));
        headers.set("Cache-Control", "no-cache");
        exchange.sendResponseHeaders(200, "HEAD".equalsIgnoreCase(exchange.getRequestMethod()) ? -1 : content.length);
        if (!"HEAD".equalsIgnoreCase(exchange.getRequestMethod())) {
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(content);
            }
        } else {
            exchange.close();
        }
    }

    private static String guessContentType(String filename) {
        String lower = filename.toLowerCase();
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    private static void sendCorsPreflight(HttpExchange exchange) throws IOException {
        Headers h = exchange.getResponseHeaders();
        h.set("Access-Control-Allow-Origin", "*");
        h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        h.set("Access-Control-Allow-Headers", "Content-Type");
        exchange.sendResponseHeaders(204, -1);
        exchange.close();
    }

    private static void sendJson(HttpExchange exchange, int status, Object data) throws IOException {
        byte[] bytes = Json.stringify(data).getBytes(StandardCharsets.UTF_8);
        Headers h = exchange.getResponseHeaders();
        h.set("Content-Type", "application/json; charset=utf-8");
        h.set("Access-Control-Allow-Origin", "*");
        h.set("Cache-Control", "no-store");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static void sendText(HttpExchange exchange, int status, String text, String mime) throws IOException {
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", mime + "; charset=utf-8");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = exchange.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static byte[] readLimitedBytes(InputStream is, int maxBytes) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int total = 0;
        int n;
        while ((n = is.read(buf)) != -1) {
            total += n;
            if (total > maxBytes) {
                throw new IllegalArgumentException("Request body exceeds 2 MB limit");
            }
            baos.write(buf, 0, n);
        }
        return baos.toByteArray();
    }

    private static void deleteDirectoryQuietly(Path dir) {
        if (dir == null || !Files.exists(dir)) return;
        try (var walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                try { Files.deleteIfExists(p); } catch (IOException ignored) {}
            });
        } catch (IOException ignored) {
        }
    }

    private static List<Map<String, String>> extractTestCases(Object raw) {
        List<Map<String, String>> list = new ArrayList<>();
        if (!(raw instanceof List<?> items)) return list;
        for (Object item : items) {
            if (item instanceof Map<?, ?> m) {
                Map<String, String> tc = new LinkedHashMap<>();
                tc.put("name", asString(m.get("name"), "Test"));
                tc.put("input", asString(m.get("input"), ""));
                tc.put("expected", asString(m.get("expected"), ""));
                list.add(tc);
            }
        }
        return list;
    }

    private static String asString(Object val, String def) {
        return val == null ? def : String.valueOf(val);
    }

    private static boolean asBoolean(Object val, boolean def) {
        if (val instanceof Boolean b) return b;
        if (val instanceof String s) return Boolean.parseBoolean(s);
        return def;
    }

    private static int asInt(Object val, int def) {
        if (val instanceof Number n) return n.intValue();
        if (val instanceof String s) {
            try { return Integer.parseInt(s.trim()); } catch (NumberFormatException ignored) {}
        }
        return def;
    }

    private static int clamp(int val, int min, int max) {
        return Math.max(min, Math.min(max, val));
    }

    private record StreamCapture(String text, boolean truncated) {}

    private record ProcessResult(
            int exitCode,
            String stdout,
            String stderr,
            long durationMs,
            boolean timedOut,
            boolean truncated
    ) {}

    /**
     * Minimal, RFC-8259 compliant JSON parser & serializer.
     */
    static final class Json {
        private final String src;
        private int pos;

        private Json(String src) {
            this.src = src;
        }

        static Object parse(String text) {
            if (text == null) throw new IllegalArgumentException("Empty JSON");
            Json parser = new Json(text);
            parser.skipWs();
            Object val = parser.readValue();
            parser.skipWs();
            if (parser.pos != parser.src.length()) {
                throw new IllegalArgumentException("Unexpected trailing characters in JSON");
            }
            return val;
        }

        private Object readValue() {
            skipWs();
            if (pos >= src.length()) throw new IllegalArgumentException("Unexpected end of JSON");
            char c = src.charAt(pos);
            return switch (c) {
                case '{' -> readObject();
                case '[' -> readArray();
                case '"' -> readString();
                case 't', 'f' -> readBoolean();
                case 'n' -> readNull();
                default -> {
                    if (c == '-' || (c >= '0' && c <= '9')) yield readNumber();
                    throw new IllegalArgumentException("Invalid JSON token at " + pos);
                }
            };
        }

        private Map<String, Object> readObject() {
            Map<String, Object> map = new LinkedHashMap<>();
            pos++; // '{'
            skipWs();
            if (peek('}')) {
                pos++;
                return map;
            }
            while (true) {
                skipWs();
                if (!peek('"')) throw new IllegalArgumentException("Expected string key at " + pos);
                String key = readString();
                skipWs();
                expect(':');
                Object val = readValue();
                map.put(key, val);
                skipWs();
                if (peek(',')) {
                    pos++;
                } else if (peek('}')) {
                    pos++;
                    break;
                } else {
                    throw new IllegalArgumentException("Expected ',' or '}' at " + pos);
                }
            }
            return map;
        }

        private List<Object> readArray() {
            List<Object> list = new ArrayList<>();
            pos++; // '['
            skipWs();
            if (peek(']')) {
                pos++;
                return list;
            }
            while (true) {
                list.add(readValue());
                skipWs();
                if (peek(',')) {
                    pos++;
                } else if (peek(']')) {
                    pos++;
                    break;
                } else {
                    throw new IllegalArgumentException("Expected ',' or ']' at " + pos);
                }
            }
            return list;
        }

        private String readString() {
            expect('"');
            StringBuilder sb = new StringBuilder();
            while (pos < src.length()) {
                char c = src.charAt(pos++);
                if (c == '"') return sb.toString();
                if (c == '\\') {
                    if (pos >= src.length()) throw new IllegalArgumentException("Unterminated escape");
                    char esc = src.charAt(pos++);
                    switch (esc) {
                        case '"', '\\', '/' -> sb.append(esc);
                        case 'b' -> sb.append('\b');
                        case 'f' -> sb.append('\f');
                        case 'n' -> sb.append('\n');
                        case 'r' -> sb.append('\r');
                        case 't' -> sb.append('\t');
                        case 'u' -> {
                            if (pos + 4 > src.length()) throw new IllegalArgumentException("Invalid unicode escape");
                            String hex = src.substring(pos, pos + 4);
                            pos += 4;
                            sb.append((char) Integer.parseInt(hex, 16));
                        }
                        default -> throw new IllegalArgumentException("Invalid escape \\" + esc);
                    }
                } else {
                    sb.append(c);
                }
            }
            throw new IllegalArgumentException("Unterminated JSON string");
        }

        private Number readNumber() {
            int start = pos;
            if (src.charAt(pos) == '-') pos++;
            while (pos < src.length() && Character.isDigit(src.charAt(pos))) pos++;
            boolean isFloat = false;
            if (pos < src.length() && src.charAt(pos) == '.') {
                isFloat = true;
                pos++;
                while (pos < src.length() && Character.isDigit(src.charAt(pos))) pos++;
            }
            if (pos < src.length() && (src.charAt(pos) == 'e' || src.charAt(pos) == 'E')) {
                isFloat = true;
                pos++;
                if (pos < src.length() && (src.charAt(pos) == '+' || src.charAt(pos) == '-')) pos++;
                while (pos < src.length() && Character.isDigit(src.charAt(pos))) pos++;
            }
            String numStr = src.substring(start, pos);
            return isFloat ? Double.parseDouble(numStr) : Long.parseLong(numStr);
        }

        private Boolean readBoolean() {
            if (src.startsWith("true", pos)) {
                pos += 4;
                return Boolean.TRUE;
            }
            if (src.startsWith("false", pos)) {
                pos += 5;
                return Boolean.FALSE;
            }
            throw new IllegalArgumentException("Invalid boolean at " + pos);
        }

        private Object readNull() {
            if (src.startsWith("null", pos)) {
                pos += 4;
                return null;
            }
            throw new IllegalArgumentException("Invalid null at " + pos);
        }

        private void skipWs() {
            while (pos < src.length() && Character.isWhitespace(src.charAt(pos))) pos++;
        }

        private boolean peek(char c) {
            return pos < src.length() && src.charAt(pos) == c;
        }

        private void expect(char c) {
            if (pos >= src.length() || src.charAt(pos) != c) {
                throw new IllegalArgumentException("Expected '" + c + "' at " + pos);
            }
            pos++;
        }

        static String stringify(Object value) {
            StringBuilder sb = new StringBuilder();
            writeJson(value, sb);
            return sb.toString();
        }

        private static void writeJson(Object value, StringBuilder sb) {
            if (value == null) {
                sb.append("null");
            } else if (value instanceof Boolean || value instanceof Number) {
                sb.append(value);
            } else if (value instanceof String s) {
                sb.append('"');
                for (int i = 0; i < s.length(); i++) {
                    char c = s.charAt(i);
                    switch (c) {
                        case '"' -> sb.append("\\\"");
                        case '\\' -> sb.append("\\\\");
                        case '\b' -> sb.append("\\b");
                        case '\f' -> sb.append("\\f");
                        case '\n' -> sb.append("\\n");
                        case '\r' -> sb.append("\\r");
                        case '\t' -> sb.append("\\t");
                        default -> {
                            if (c < 0x20) {
                                sb.append(String.format("\\u%04x", (int) c));
                            } else {
                                sb.append(c);
                            }
                        }
                    }
                }
                sb.append('"');
            } else if (value instanceof Map<?, ?> map) {
                sb.append('{');
                boolean first = true;
                for (Map.Entry<?, ?> entry : map.entrySet()) {
                    if (!first) sb.append(',');
                    first = false;
                    writeJson(String.valueOf(entry.getKey()), sb);
                    sb.append(':');
                    writeJson(entry.getValue(), sb);
                }
                sb.append('}');
            } else if (value instanceof Iterable<?> list) {
                sb.append('[');
                boolean first = true;
                for (Object item : list) {
                    if (!first) sb.append(',');
                    first = false;
                    writeJson(item, sb);
                }
                sb.append(']');
            } else {
                writeJson(String.valueOf(value), sb);
            }
        }
    }
}
