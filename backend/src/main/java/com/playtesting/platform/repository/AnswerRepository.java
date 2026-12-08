package com.playtesting.platform.repository;

import com.playtesting.platform.entity.Answer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AnswerRepository extends JpaRepository<Answer, Long> {

    void deleteByResponseFormGameId(Long gameId);
}
