package com.gt.codinnator.domain.git.controller;

import com.gt.codinnator.domain.git.dto.*;
import com.gt.codinnator.domain.git.service.GitService;
import lombok.AllArgsConstructor;
import org.eclipse.jgit.api.errors.GitAPIException;
import org.eclipse.jgit.lib.Ref;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@RestController
@AllArgsConstructor
@RequestMapping("/api/v1/room/git")
public class GitController {
    private final GitService gitService;

    // 저장 버튼 (add 눌렀을 때 바뀐 파일들 하드디스크에 저장하기 & git add 실행하기)
    @PostMapping("{roomId}/add")
    public ResponseEntity<Void> gitAdd(@PathVariable Long roomId, @RequestBody List<ChangeFileDto> changeFiles) throws Exception {
        gitService.saveAndGitAdd(roomId, changeFiles);
        return ResponseEntity.ok().build();
    }
    // 커밋 버튼 (커밋 메시지 받아서 git commit 실행하기)
    @PostMapping("{roomId}/commit")
    public ResponseEntity<Void> gitCommit(@PathVariable Long roomId, @RequestBody CommitRequestDto commitRequestDto) throws Exception {
        gitService.commitMessage(roomId, commitRequestDto.getMessage());
        return ResponseEntity.ok().build();
    }

    // 푸시 버튼 (원격 저장소에 푸시하기)
    @GetMapping("/{roomId}/push")
    public ResponseEntity<Void> gitPush(@PathVariable Long roomId) throws Exception {
        gitService.pushToRemote(roomId);
        return ResponseEntity.ok().build();
    }
    // 커밋 히스토리 확인하기
    @GetMapping("/{roomId}/history")
    public ResponseEntity<List<CommitHistoryDto>> getHistoryList(@PathVariable Long roomId) throws Exception {
        return ResponseEntity.ok(gitService.getCommitHistory(roomId));
    }

    // 바뀐 파일 목록들 확인하기
    @GetMapping("/{roomId}/history/detail")
    public ResponseEntity<List<CommitFileInfoDto>> detailHistory(@PathVariable Long roomId, @RequestParam String commitHash) throws GitAPIException, IOException {
        return ResponseEntity.ok(gitService.commitHistoryDetail(roomId, commitHash));
    }

    // 커밋 파일 상세보기
    @GetMapping("/{roomId}/history/fileContent")
    public ResponseEntity<String> detailHistoryFileContent(@PathVariable Long roomId, @ModelAttribute CommitFileDetailDto fileDetailDto) throws Exception {
        return ResponseEntity.ok(gitService.getCommitFileContent(roomId, fileDetailDto.getHashcode(), fileDetailDto.getFilePath()));
    }

    // revert 하기
    @GetMapping("/{roomId}/history/revert")
    public ResponseEntity<Integer> revertFile(@PathVariable Long roomId, @RequestParam String hashcode) throws GitAPIException, IOException {
        return ResponseEntity.ok(gitService.rollbackToCommit(roomId, hashcode));
    }
}
