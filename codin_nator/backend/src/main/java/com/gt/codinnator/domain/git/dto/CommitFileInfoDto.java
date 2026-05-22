package com.gt.codinnator.domain.git.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@AllArgsConstructor
public class CommitFileInfoDto {
    private String changeType;
    private String filePath;
}
