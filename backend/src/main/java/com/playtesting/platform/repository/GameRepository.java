package com.playtesting.platform.repository;

import com.playtesting.platform.entity.Game;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GameRepository extends JpaRepository<Game, Long> {

    List<Game> findAllByOrderByCreatedAtDesc();

    List<Game> findAllByCreatorIdOrderByCreatedAtDesc(Long creatorId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select game from Game game where game.id = :gameId")
    Optional<Game> findByIdForUpdate(@Param("gameId") Long gameId);
}
