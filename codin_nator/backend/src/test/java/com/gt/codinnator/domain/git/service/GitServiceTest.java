package com.gt.codinnator.domain.git.service;

import com.gt.codinnator.domain.git.dto.ChangeFileDto;
import com.gt.codinnator.domain.room.entity.Room;
import com.gt.codinnator.domain.room.repository.RoomRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.time.LocalTime;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@SpringBootTest
public class GitServiceTest {

    @Autowired
    private GitService gitService;
    @Autowired
    private RoomRepository roomRepository;


    @Test
    @DisplayName("같은 방(Room)에서 동시에 100번의 Git Add 요청이 들어와도 에러 없이 순차적으로 처리되어야 한다.")
    public void testConcurrentGitAddInSameRoom() throws InterruptedException {
        // 1. 동시에 요청을 보낼 가상의 유저 수 (100명)
        int threadCount = 1000;

        // 2. 가상의 유저 100명을 수용할 수 있는 스레드 부대 생성
        ExecutorService executorService = Executors.newFixedThreadPool(32);

        // 3. 100명이 모두 끝날 때까지 메인 스레드가 기다리게 해주는 타이머 (카운트다운)
        CountDownLatch latch = new CountDownLatch(threadCount);

        // 테스트용 더미 데이터
        Long roomId = 94L; // 17번 방에 100명이 동시에 접근한다고 가정!
        List<ChangeFileDto> dummyFiles = List.of(new ChangeFileDto(5427L, "코드 내용"));

        System.out.println("=== 🚦 동시성 테스트 시작 (100명 동시 요청) ===");

        // 4. 100명의 스레드에게 동시에 "저장해!" 라고 명령을 내림
        for (int i = 0; i < threadCount; i++) {
            executorService.submit(() -> {
                try {
                    // 바로 이 부분이 핵심입니다. 수십 개의 스레드가 0.001초 차이로 이 메서드를 들이받습니다.
                    gitService.saveAndGitAdd(roomId, dummyFiles);
                } catch (Exception e) {
                    // 락(Lock) 처리가 안 되어 있다면 여기서 JGit의 LockFailedException 이 미친듯이 터질 겁니다.
                    System.err.println("❌ 에러 발생: " + e.getMessage());
                } finally {
                    // 작업이 성공하든 에러가 나든, 내 작업이 끝났다고 카운트를 1 깎음
                    latch.countDown();
                }
            });
        }

        // 5. 100명의 작업이 모두 끝날 때까지 대기
        latch.await();

        System.out.println("=== 🏁 동시성 테스트 완료 ===");

        // 테스트 통과 여부 확인: 콘솔에 LockFailedException 빨간 줄이 하나도 없으면 락이 완벽히 작동한 것입니다!
    }
    @Test
    @DisplayName("synchronized는 방 번호가 달라도 무조건 앞 사람을 기다리게 만든다.")
    public void testSynchronizedBlocksOtherRooms() throws Exception {

        // 1. 서로 전혀 다른 두 개의 방(Room) 생성
        Room room1 = roomRepository.save(Room.builder().build()); // 예: 1번 방
        Room room2 = roomRepository.save(Room.builder().build()); // 예: 2번 방

        // (실제 JGit init 코드는 필요하다면 추가)

        ExecutorService executorService = Executors.newFixedThreadPool(2);
        CountDownLatch latch = new CountDownLatch(2);
        List<ChangeFileDto> dummyFiles;

        System.out.println("=== 🚦 멀티룸 동시성 테스트 시작: " + LocalTime.now() + " ===");
        long startTime = System.currentTimeMillis();
        dummyFiles = List.of(new ChangeFileDto(5427L, "코드"));
        // 스레드 A: 1번 방 작업 시작!
        List<ChangeFileDto> finalDummyFiles = dummyFiles;
        executorService.submit(() -> {
            try {
                System.out.println("👉 [스레드 A] 1번 방 저장 요청: " + LocalTime.now());
                gitService.saveAndGitAdd(94L, finalDummyFiles);
            } catch (Exception e) {
                e.printStackTrace();
            } finally {
                latch.countDown();
            }
        });
        dummyFiles = List.of(new ChangeFileDto(5601L, "코드"));
        // 스레드 B: 2번 방 작업 시작! (스레드 A와 거의 0.001초 차이로 동시 실행됨)
        List<ChangeFileDto> finalDummyFiles1 = dummyFiles;
        executorService.submit(() -> {
            try {
                System.out.println("👉 [스레드 B] 2번 방 저장 요청: " + LocalTime.now());
                gitService.saveAndGitAdd(96L, finalDummyFiles1);
            } catch (Exception e) {
                e.printStackTrace();
            } finally {
                latch.countDown();
            }
        });

        latch.await(); // 두 스레드가 끝날 때까지 대기

        long endTime = System.currentTimeMillis();
        System.out.println("=== 🏁 멀티룸 테스트 완료 ===");
        System.out.println("총 소요 시간: " + (endTime - startTime) / 1000.0 + "초");
    }
}