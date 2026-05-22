package com.gt.codinnator.domain.git.dto;

import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
public class CommitFileDetailDto {
    private Long roomId;
    private String hashcode;
    private String filePath;
}
