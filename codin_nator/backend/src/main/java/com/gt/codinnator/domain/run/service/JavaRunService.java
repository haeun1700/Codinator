package com.gt.codinnator.domain.run.service;

import com.gt.codinnator.domain.editor.entity.FileNode;
import com.gt.codinnator.domain.editor.repository.FileRepository;
import com.gt.codinnator.domain.run.dto.JavaRunRequest;
import com.gt.codinnator.domain.run.dto.JavaRunResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Java 파일 실행 서비스
 * - 단일 Java 파일 컴파일 및 실행
 * - IntelliJ 스타일 실행 기능 구현
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class JavaRunService {

    private final FileRepository fileRepository;

    @Value("${file.path}")
    private String filePath;

    /**
     * 실행 타임아웃 (초)
     * - 무한루프 방지를 위해 10초로 제한
     */
    private static final int EXECUTION_TIMEOUT_SECONDS = 10;

    /**
     * Java 파일 컴파일 및 실행
     *
     * @param roomId  방 ID
     * @param fileId  파일 ID
     * @param request 실행 요청 (에디터 코드 내용 포함)
     * @return 실행 결과
     */
    public JavaRunResponse runJavaFile(Long roomId, Long fileId, JavaRunRequest request) {
        long startTime = System.currentTimeMillis();

        try {
            // 1. 파일 정보 조회
            FileNode fileNode = fileRepository.findById(fileId)
                    .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 파일입니다."));

            // 2. 방 ID 검증
            if (!fileNode.getRoomId().equals(roomId)) {
                return JavaRunResponse.failure("해당 방에 존재하지 않는 파일입니다.");
            }

            // 3. Java 파일인지 검증
            if (!fileNode.getFileName().endsWith(".java")) {
                return JavaRunResponse.failure("Java 파일만 실행할 수 있습니다.");
            }

            // 4. 에디터 내용으로 임시 파일 생성
            String javaCode = request.getContent();
            if (javaCode == null || javaCode.trim().isEmpty()) {
                return JavaRunResponse.failure("실행할 코드가 없습니다.");
            }

            // 5. 클래스명 추출 (public class 또는 class 키워드에서)
            String className = extractClassName(javaCode);
            if (className == null) {
                return JavaRunResponse.failure("클래스명을 찾을 수 없습니다. 올바른 Java 파일인지 확인하세요.");
            }

            // 6. main 메서드 존재 여부 확인
            if (!hasMainMethod(javaCode)) {
                return JavaRunResponse.failure("main 메서드가 없습니다. 실행 가능한 Java 파일이 아닙니다.");
            }

            // 7. 임시 디렉토리 생성
            Path tempDir = createTempDirectory(roomId);

            // 8. Java 파일 저장
            Path javaFilePath = tempDir.resolve(className + ".java");
            Files.writeString(javaFilePath, javaCode, StandardCharsets.UTF_8);

            // 9. 컴파일
            ProcessBuilder compileBuilder = new ProcessBuilder(
                    "javac", "-encoding", "UTF-8", className + ".java"
            );
            compileBuilder.directory(tempDir.toFile());
            compileBuilder.redirectErrorStream(true);

            Process compileProcess = compileBuilder.start();
            String compileOutput = readProcessOutput(compileProcess);
            boolean compileSuccess = compileProcess.waitFor(EXECUTION_TIMEOUT_SECONDS, TimeUnit.SECONDS);

            if (!compileSuccess) {
                compileProcess.destroyForcibly();
                return JavaRunResponse.failure("컴파일 시간 초과 (타임아웃)");
            }

            if (compileProcess.exitValue() != 0) {
                return JavaRunResponse.failure("컴파일 오류:\n" + compileOutput);
            }

            // 10. 실행
            ProcessBuilder runBuilder = new ProcessBuilder(
                    "java", "-Dfile.encoding=UTF-8", className
            );
            runBuilder.directory(tempDir.toFile());
            runBuilder.redirectErrorStream(true);

            Process runProcess = runBuilder.start();
            String runOutput = readProcessOutput(runProcess);
            boolean runSuccess = runProcess.waitFor(EXECUTION_TIMEOUT_SECONDS, TimeUnit.SECONDS);

            if (!runSuccess) {
                runProcess.destroyForcibly();
                return JavaRunResponse.failure("실행 시간 초과 (타임아웃 " + EXECUTION_TIMEOUT_SECONDS + "초)");
            }

            long executionTime = System.currentTimeMillis() - startTime;

            if (runProcess.exitValue() != 0) {
                return JavaRunResponse.failure("런타임 오류:\n" + runOutput);
            }

            // 11. 성공 응답
            return JavaRunResponse.success(
                    runOutput.isEmpty() ? "(출력 없음)" : runOutput,
                    executionTime
            );

        } catch (Exception e) {
            log.error("Java 실행 중 오류 발생: roomId={}, fileId={}", roomId, fileId, e);
            return JavaRunResponse.failure("실행 중 오류 발생: " + e.getMessage());
        }
    }

    /**
     * Java 코드에서 클래스명 추출
     * - public class ClassName 또는 class ClassName 패턴 매칭
     */
    private String extractClassName(String javaCode) {
        // public class 먼저 시도
        Pattern publicPattern = Pattern.compile("public\\s+class\\s+(\\w+)");
        Matcher publicMatcher = publicPattern.matcher(javaCode);
        if (publicMatcher.find()) {
            return publicMatcher.group(1);
        }

        // 일반 class 시도
        Pattern classPattern = Pattern.compile("class\\s+(\\w+)");
        Matcher classMatcher = classPattern.matcher(javaCode);
        if (classMatcher.find()) {
            return classMatcher.group(1);
        }

        return null;
    }

    /**
     * main 메서드 존재 여부 확인
     */
    private boolean hasMainMethod(String javaCode) {
        // public static void main(String[] args) 또는 public static void main(String... args)
        Pattern mainPattern = Pattern.compile(
                "public\\s+static\\s+void\\s+main\\s*\\(\\s*String\\s*\\[?\\]?\\s*\\w*\\s*\\)"
        );
        return mainPattern.matcher(javaCode).find();
    }

    /**
     * 임시 디렉토리 생성
     */
    private Path createTempDirectory(Long roomId) throws IOException {
        Path tempDir = Paths.get(filePath, "temp", "java-run", String.valueOf(roomId),
                String.valueOf(System.currentTimeMillis()));
        Files.createDirectories(tempDir);
        return tempDir;
    }

    /**
     * 프로세스 출력 읽기
     */
    private String readProcessOutput(Process process) throws IOException {
        StringBuilder output = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(process.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                output.append(line).append("\n");
            }
        }
        return output.toString().trim();
    }
}
