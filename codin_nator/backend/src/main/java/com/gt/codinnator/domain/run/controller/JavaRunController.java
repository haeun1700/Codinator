package com.gt.codinnator.domain.run.controller;

import com.gt.codinnator.domain.run.dto.JavaRunRequest;
import com.gt.codinnator.domain.run.dto.JavaRunResponse;
import com.gt.codinnator.domain.run.service.JavaRunService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Java 파일 실행 컨트롤러
 * - 단일 Java 파일 컴파일 및 실행 API
 * - IntelliJ 스타일 Run 버튼 기능 지원
 *
 * API 엔드포인트:
 * POST /api/v1/room/{roomId}/run-java/{fileId}
 */
@Slf4j
@RestController
@RequestMapping("/api/v1/room")
@RequiredArgsConstructor
public class JavaRunController {

    private final JavaRunService javaRunService;

    /**
     * Java 파일 실행
     *
     * @param roomId  방 ID
     * @param fileId  파일 ID
     * @param request 실행 요청 (에디터의 현재 코드 내용)
     * @return 실행 결과 (출력, 에러, 실행시간)
     *
     * 요청 예시:
     * POST /api/v1/room/123/run-java/456
     * {
     *   "content": "public class Main { public static void main(String[] args) { System.out.println(\"Hello\"); } }"
     * }
     *
     * 성공 응답 예시:
     * {
     *   "success": true,
     *   "output": "Hello",
     *   "error": null,
     *   "executionTime": 1234
     * }
     *
     * 실패 응답 예시:
     * {
     *   "success": false,
     *   "output": null,
     *   "error": "컴파일 오류: ...",
     *   "executionTime": 0
     * }
     */
    @PostMapping("/{roomId}/run-java/{fileId}")
    public ResponseEntity<JavaRunResponse> runJavaFile(
            @PathVariable Long roomId,
            @PathVariable Long fileId,
            @RequestBody JavaRunRequest request
    ) {
        log.info("Java 파일 실행 요청: roomId={}, fileId={}", roomId, fileId);

        JavaRunResponse response = javaRunService.runJavaFile(roomId, fileId, request);

        if (response.isSuccess()) {
            log.info("Java 파일 실행 성공: roomId={}, fileId={}, 실행시간={}ms",
                    roomId, fileId, response.getExecutionTime());
            return ResponseEntity.ok(response);
        } else {
            log.warn("Java 파일 실행 실패: roomId={}, fileId={}, 오류={}",
                    roomId, fileId, response.getError());
            // 실패해도 200 OK로 응답 (프론트엔드에서 success 필드로 구분)
            return ResponseEntity.ok(response);
        }
    }
}
