package com.playtesting.platform.repository;

import com.playtesting.platform.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuestionRepository extends JpaRepository<Question, Long> {

    void deleteByFormGameId(Long gameId);

    void deleteByFormId(Long formId);
}
