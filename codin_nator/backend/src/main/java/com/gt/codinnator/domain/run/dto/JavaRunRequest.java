package com.gt.codinnator.domain.run.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Java 파일 실행 요청 DTO
 * - 프론트엔드에서 현재 에디터의 코드 내용을 전송
 * - IntelliJ 스타일 단일 Java 파일 실행용
 */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class JavaRunRequest {

    /**
     * 현재 에디터에서 수정된 Java 코드 내용
     * - DB에 저장된 내용이 아닌 실시간 에디터 내용을 사용
     */
    private String content;
}
