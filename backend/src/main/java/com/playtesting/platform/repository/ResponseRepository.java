package com.playtesting.platform.repository;

import com.playtesting.platform.entity.Response;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ResponseRepository extends JpaRepository<Response, Long> {

    List<Response> findAllByFormGameIdOrderBySubmittedAtDesc(Long gameId);

    List<Response> findAllByOrderBySubmittedAtDesc();

    @EntityGraph(attributePaths = {
            "form", "form.game", "form.game.creator", "tester", "answers", "answers.question"
    })
    @Query("select distinct response from Response response order by response.submittedAt desc")
    List<Response> findAllForAdminReport();

    long countByFormId(Long formId);

    void deleteByFormId(Long formId);

    void deleteByFormGameId(Long gameId);

    long countByTesterId(Long testerId);

    boolean existsByTesterIdAndFormGameIdAndEvaluatedVersion(
            Long testerId, Long gameId, String evaluatedVersion);

    List<Response> findAllByTesterIdOrderBySubmittedAtDesc(Long testerId);

    List<Response> findAllByFormGameCreatorId(Long creatorId);
}
