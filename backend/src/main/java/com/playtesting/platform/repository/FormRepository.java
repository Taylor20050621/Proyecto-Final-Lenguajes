package com.playtesting.platform.repository;

import com.playtesting.platform.entity.Form;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FormRepository extends JpaRepository<Form, Long> {

    Optional<Form> findByGameIdAndActiveTrue(Long gameId);

    boolean existsByGameId(Long gameId);

    Optional<Form> findFirstByGameIdOrderByCreatedAtDesc(Long gameId);

    List<Form> findAllByGameIdOrderByCreatedAtDesc(Long gameId);

    List<Form> findAllByOrderByCreatedAtDesc();

    void deleteByGameId(Long gameId);
}
