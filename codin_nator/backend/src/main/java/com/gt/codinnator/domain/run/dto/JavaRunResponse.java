package com.gt.codinnator.domain.run.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Java 파일 실행 응답 DTO
 * - 컴파일 및 실행 결과를 프론트엔드로 전달
 * - IntelliJ 스타일 터미널 출력용
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class JavaRunResponse {

    /**
     * 실행 성공 여부
     */
    private boolean success;

    /**
     * 실행 결과 출력 (stdout)
     * - 프로그램의 표준 출력 내용
     */
    private String output;

    /**
     * 에러 메시지 (stderr 또는 컴파일 에러)
     * - 컴파일 실패 시 컴파일 에러 메시지
     * - 런타임 에러 시 예외 메시지
     */
    private String error;

    /**
     * 실행 시간 (밀리초)
     */
    private long executionTime;

    /**
     * 성공 응답 생성 헬퍼 메서드
     */
    public static JavaRunResponse success(String output, long executionTime) {
        return JavaRunResponse.builder()
                .success(true)
                .output(output)
                .error(null)
                .executionTime(executionTime)
                .build();
    }

    /**
     * 실패 응답 생성 헬퍼 메서드
     */
    public static JavaRunResponse failure(String error) {
        return JavaRunResponse.builder()
                .success(false)
                .output(null)
                .error(error)
                .executionTime(0)
                .build();
    }
}
