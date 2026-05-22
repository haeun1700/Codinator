package com.gt.codinnator.domain.git.service;

import com.gt.codinnator.domain.editor.service.CodeService;
import com.gt.codinnator.domain.git.dto.ChangeFileDto;
import com.gt.codinnator.domain.git.dto.CommitFileInfoDto;
import com.gt.codinnator.domain.git.dto.CommitHistoryDto;
import com.gt.codinnator.domain.room.entity.Room;
import com.gt.codinnator.domain.room.repository.RoomRepository;
import com.gt.codinnator.domain.user.entity.User;
import com.gt.codinnator.domain.user.repository.UserRepository;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.eclipse.jgit.api.Git;
import org.eclipse.jgit.api.errors.GitAPIException;
import org.eclipse.jgit.diff.DiffEntry;
import org.eclipse.jgit.diff.DiffFormatter;
import org.eclipse.jgit.lib.ObjectId;
import org.eclipse.jgit.lib.ObjectLoader;
import org.eclipse.jgit.lib.Ref;
import org.eclipse.jgit.lib.Repository;
import org.eclipse.jgit.revwalk.RevCommit;
import org.eclipse.jgit.revwalk.RevWalk;
import org.eclipse.jgit.transport.CredentialsProvider;
import org.eclipse.jgit.transport.RefSpec;
import org.eclipse.jgit.transport.UsernamePasswordCredentialsProvider;
import org.eclipse.jgit.treewalk.AbstractTreeIterator;
import org.eclipse.jgit.treewalk.CanonicalTreeParser;
import org.eclipse.jgit.treewalk.EmptyTreeIterator;
import org.eclipse.jgit.treewalk.TreeWalk;
import org.eclipse.jgit.treewalk.filter.PathFilter;
import org.eclipse.jgit.util.io.DisabledOutputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.w3c.dom.traversal.TreeWalker;

import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

@Service
@Slf4j
@RequiredArgsConstructor
public class GitService {
    private final CodeService codeService;
    private final RoomRepository roomRepository;
    private final UserRepository userRepository;

    @Value("${file.path}")
    private String filePath;

    private final ConcurrentHashMap<Long, ReentrantLock> roomLocks = new ConcurrentHashMap<>();

    private ReentrantLock getLock(Long roomId){
        return roomLocks.computeIfAbsent(roomId, id -> new ReentrantLock(true));
    }

    private Room findRoom(Long roomId){
        return roomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));
    }

    private Git openGit(Long roomId) throws IOException {
        String fullPath = String.format("%s/%d", filePath, roomId);
        return Git.open(new File(fullPath));
    }

    /**
     * git add 실행
     * @param roomId
     * @param changeFiles
     * @throws IOException
     * @throws GitAPIException
     */
    public void saveAndGitAdd(Long roomId, List<ChangeFileDto> changeFiles) throws IOException, GitAPIException {
        Room room = findRoom(roomId);
        ReentrantLock lock = getLock(roomId);
        lock.lock();

        try{
            codeService.saveChangeFiles(room.getRoomId(), changeFiles);
            try(Git git = openGit(room.getRoomId())){
                git.add().addFilepattern(".").call();
                log.info("git add 완료 - roomId: {}", roomId);
            }
        } finally {
            lock.unlock();
        }
    }

    /**
     * git commit 실행
     * @param roomId
     * @param message
     * @throws Exception
     */
    public void commitMessage(Long roomId, String message) throws Exception {
        Room room = findRoom(roomId);
        User user = userRepository.findByGitId(String.valueOf(room.getUserId()))
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        ReentrantLock lock = getLock(roomId);
        lock.lock();

        try{
            try (Git git = openGit(roomId)) {
                git.commit()
                        .setMessage(message)
                        .setAuthor(user.getGitId(), user.getEmail() != null ? user.getEmail(): "user@codinnator.com")
                        .call();
                log.info("git commit 완료 - roomId: {}", roomId);
            }
        } finally {
            lock.unlock();
        }
    }

    /**
     * git push 실행
     * @param roomId
     * @throws Exception
     */
    public void pushToRemote(Long roomId) throws Exception {
        Room room = findRoom(roomId);
        User user = userRepository.findByGitId(String.valueOf(room.getUserId()))
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        ReentrantLock lock = getLock(roomId);
        lock.lock();
        try{
            try(Git git = openGit(roomId)) {
                git.push()
                        .setCredentialsProvider(new UsernamePasswordCredentialsProvider(user.getGitId(), user.getGitToken()))
                        .setRemote("origin")
                        .setRefSpecs(new RefSpec("HEAD:refs/heads/"+room.getBranch()))
                        .call();
                log.info("git push 완료 - roomId :{}", roomId);
            }
        } finally {
            lock.unlock();
        }
    }

    /**
     * 커밋 기록 확인
     * @param roomId
     * @return
     * @throws Exception
     */
    public List<CommitHistoryDto> getCommitHistory(Long roomId) throws Exception {
        Room room = findRoom(roomId);
        ReentrantLock lock = getLock(room.getRoomId());

        lock.lock();
        try (Git git = openGit(roomId)) {
            Iterable<RevCommit> commits = git.log().call();
            List<CommitHistoryDto> historyDtos = new ArrayList<>();

            for(RevCommit r : commits){
                historyDtos.add(new CommitHistoryDto(
                        r.getName(),
                        r.getAuthorIdent().getName(),
                        r.getFullMessage(),
                        r.getCommitTime()));
            }
            return historyDtos;
        } finally {
            lock.unlock();
        }
    }

    public List<CommitFileInfoDto> commitHistoryDetail(Long roomId, String commitHash) throws IOException, GitAPIException {
        Room room = findRoom(roomId);
        List<CommitFileInfoDto> changedFiles = new ArrayList<>();

        try(Git git = openGit(roomId)) {
            Repository repository = git.getRepository();
            ObjectId commitId = repository.resolve(commitHash);
            // 해당 커밋 찾기
            RevWalk revWalk = new RevWalk(repository);
            RevCommit commit = revWalk.parseCommit(commitId);

            //이전 커밋과 현재 커밋 비교해서 바뀐 파일 뽑는 것
            DiffFormatter diffFormatter = new DiffFormatter(DisabledOutputStream.INSTANCE);
            diffFormatter.setRepository(repository);
            diffFormatter.setDetectRenames(true);

            AbstractTreeIterator parentTreeParser;

            if(commit.getParentCount() > 0) {
                RevCommit parentCommit = revWalk.parseCommit(commit.getParent(0).getId());
                parentTreeParser = new CanonicalTreeParser(null, repository.newObjectReader(), parentCommit.getTree());
            } else {
                parentTreeParser = new EmptyTreeIterator();
            }

            AbstractTreeIterator currentTreeParser = new CanonicalTreeParser(null, repository.newObjectReader(), commit.getTree().getId());

            List<DiffEntry> diffs = diffFormatter.scan(parentTreeParser, currentTreeParser);

            for(DiffEntry diff : diffs) {
                String path = diff.getChangeType() == DiffEntry.ChangeType.DELETE ? diff.getOldPath() : diff.getNewPath();
                changedFiles.add(new CommitFileInfoDto(diff.getChangeType().name(), path));
            }
            return changedFiles;
        } catch (Exception e){
            return null;
        }
    }
    public String getCommitFileContent(Long roomId, String commitHash, String targetFilePath) throws Exception {
        Room room = findRoom(roomId);

        // 이 작업은 하드디스크를 수정하지 않고 Git 내부 DB만 읽는 거라
        // ReentrantLock이 굳이 없어도 되지만, 안전을 위해 걸어두어도 무방합니다.

        try (Git git = openGit(roomId)) {
            Repository repository = git.getRepository();

            // 1. 문자열 해시값("7a9b2c...")을 JGit이 이해하는 진짜 ID 객체로 변환
            ObjectId commitId = repository.resolve(commitHash);
            if (commitId == null) {
                throw new IllegalArgumentException("존재하지 않는 커밋 해시입니다.");
            }

            // 2. RevWalk: Git 역사책을 뒤져서 해당 커밋을 찾아냅니다.
            try (RevWalk revWalk = new RevWalk(repository)) {
                RevCommit commit = revWalk.parseCommit(commitId);

                // 3. TreeWalk: 그 커밋 당시의 폴더/파일 구조(Tree) 안으로 들어갑니다.
                try (TreeWalk treeWalk = new TreeWalk(repository)) {
                    treeWalk.addTree(commit.getTree());
                    treeWalk.setRecursive(true); // 하위 폴더까지 다 뒤지기

                    // 찾고 싶은 특정 파일 이름(targetFilePath)으로 필터를 겁니다. (예: "Index.java")
                    treeWalk.setFilter(PathFilter.create(targetFilePath));

                    if (!treeWalk.next()) {
                        return "해당 커밋에는 이 파일이 존재하지 않습니다.";
                    }

                    // 4. ObjectLoader: 드디어 찾은 파일을 압축 해제해서 바이트(Byte)로 꺼냅니다!
                    ObjectId objectId = treeWalk.getObjectId(0);
                    ObjectLoader loader = repository.open(objectId);

                    // 바이트를 우리가 읽을 수 있는 String(UTF-8) 코드로 변환해서 반환
                    return new String(loader.getBytes(), StandardCharsets.UTF_8);
                }
            }
        }
    }
    public int rollbackToCommit(Long roomId, String targetCommitHash) throws IOException, GitAPIException {
        Room room = findRoom(roomId);
        User user = userRepository.findByGitId(String.valueOf(room.getUserId())).orElseThrow(() -> new IllegalArgumentException("사용자를 찾을 수 없습니다."));
        ReentrantLock lock = getLock(room.getRoomId());
        lock.lock();

        System.out.println("확인"+targetCommitHash);
        try (Git git = openGit(roomId)) {
            Repository repository = git.getRepository();
            ObjectId commitId = repository.resolve(targetCommitHash);
            if (commitId == null) {
                throw new IllegalArgumentException("존재하지 않는 커밋 해시입니다.");
            }

            git.checkout()
                .setStartPoint(targetCommitHash).setAllPaths(true)
                .call();

            git.commit()
                    .setMessage("커밋 복구 : " + targetCommitHash.substring(0,7))
                    .setAuthor(user.getName(), "codinnator")
                    .call();
            return 1;
        } finally {
            lock.unlock();
        }
    }
}