package com.gt.codinnator.domain.git.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class CommitHistoryDto {
    private String commitHash;
    private String authorName;
    private String message;
    private int commitTime;
}
