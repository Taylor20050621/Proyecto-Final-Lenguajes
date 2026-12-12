package com.playtesting.platform.service;

import com.playtesting.platform.dto.CreateFormRequestDto;
import com.playtesting.platform.dto.FormResponseDto;
import com.playtesting.platform.dto.QuestionResponseDto;
import com.playtesting.platform.dto.UpdateFormRequestDto;
import com.playtesting.platform.dto.UpdateQuestionRequestDto;
import com.playtesting.platform.repository.AnswerRepository;
import com.playtesting.platform.entity.Form;
import com.playtesting.platform.entity.Game;
import com.playtesting.platform.entity.GameStatus;
import com.playtesting.platform.entity.Question;
import com.playtesting.platform.repository.FormRepository;
import com.playtesting.platform.repository.GameRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FormService {

    private final FormRepository formRepository;
    private final GameRepository gameRepository;
    private final AnswerRepository answerRepository;

    public FormService(
            FormRepository formRepository, GameRepository gameRepository, AnswerRepository answerRepository) {
        this.formRepository = formRepository;
        this.gameRepository = gameRepository;
        this.answerRepository = answerRepository;
    }

    @Transactional
    public FormResponseDto create(Long gameId, CreateFormRequestDto request, String username) {
        Game game = gameRepository.findByIdForUpdate(gameId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el juego solicitado."));
        if (!game.getCreator().getUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo el creador del juego puede crear formularios.");
        }
        if (formRepository.existsByGameId(gameId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Este juego ya tiene un formulario. Edita el formulario existente.");
        }

        Form form = new Form();
        form.setGame(game);
        form.setTitle(request.title().trim());
        form.setDescription(request.description());
        request.questions().forEach(questionRequest -> {
            Question question = new Question();
            question.setQuestionText(questionRequest.questionText().trim());
            question.setQuestionType(questionRequest.questionType());
            question.setRequired(questionRequest.required());
            form.addQuestion(question);
        });
        return toResponse(formRepository.save(form));
    }

    @Transactional(readOnly = true)
    public List<FormResponseDto> findFormsForCreator(Long gameId, String username) {
        Game game = findGame(gameId);
        verifyOwnership(game, username);
        return formRepository.findFirstByGameIdOrderByCreatedAtDesc(gameId)
                .map(this::toResponse)
                .stream()
                .toList();
    }

    @Transactional
    public FormResponseDto update(Long formId, UpdateFormRequestDto request, String username) {
        Form form = formRepository.findById(formId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el formulario."));
        verifyOwnership(form.getGame(), username);
        form.setTitle(request.title().trim());
        form.setDescription(request.description());

        java.util.Map<Long, Question> existingQuestions = form.getQuestions().stream()
                .collect(java.util.stream.Collectors.toMap(Question::getId, question -> question));
        java.util.Set<Long> requestedIds = new java.util.HashSet<>();
        for (UpdateQuestionRequestDto requested : request.questions()) {
            if (requested.id() == null) {
                Question added = new Question();
                applyQuestion(added, requested);
                form.addQuestion(added);
                continue;
            }
            if (!requestedIds.add(requested.id())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No repitas preguntas en el formulario.");
            }
            Question existing = existingQuestions.get(requested.id());
            if (existing == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Una pregunta indicada no pertenece a este formulario.");
            }
            if (answerRepository.existsByQuestionId(existing.getId()) && !matches(existing, requested)) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "No puedes modificar una pregunta que ya tiene respuestas registradas. Agrega una nueva pregunta para conservar el historial.");
            }
            applyQuestion(existing, requested);
        }

        for (Question existing : existingQuestions.values()) {
            if (!requestedIds.contains(existing.getId()) && answerRepository.existsByQuestionId(existing.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "No puedes eliminar una pregunta que ya tiene respuestas registradas. Conserva la pregunta para proteger el historial.");
            }
            if (!requestedIds.contains(existing.getId())) {
                form.getQuestions().remove(existing);
            }
        }
        return toResponse(formRepository.save(form));
    }

    @Transactional(readOnly = true)
    public FormResponseDto findActiveByGameId(Long gameId) {
        return findActiveByGameId(gameId, false);
    }

    @Transactional(readOnly = true)
    public FormResponseDto findActiveByGameId(Long gameId, boolean administrator) {
        Form form = formRepository.findByGameIdAndActiveTrue(gameId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró un formulario activo."));
        if (form.getGame().getStatus() == GameStatus.EN_REVISION
                || form.getGame().getStatus() == GameStatus.RECHAZADO) {
            if (administrator && form.getGame().getStatus() == GameStatus.EN_REVISION) {
                return toResponse(form);
            }
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró un formulario activo.");
        }
        return toResponse(form);
    }

    @Transactional(readOnly = true)
    public Form findActiveEntity(Long formId) {
        return formRepository.findById(formId)
                .filter(Form::isActive)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró un formulario activo."));
    }

    private Game findGame(Long gameId) {
        return gameRepository.findById(gameId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró el juego solicitado."));
    }

    private void verifyOwnership(Game game, String username) {
        if (!game.getCreator().getUsername().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo el creador del juego puede editar este formulario.");
        }
    }

    private void applyQuestion(Question question, UpdateQuestionRequestDto request) {
        question.setQuestionText(request.questionText().trim());
        question.setQuestionType(request.questionType());
        question.setRequired(request.required());
    }

    private boolean matches(Question question, UpdateQuestionRequestDto request) {
        return question.getQuestionText().equals(request.questionText().trim())
                && question.getQuestionType() == request.questionType()
                && question.isRequired() == request.required();
    }

    private FormResponseDto toResponse(Form form) {
        List<QuestionResponseDto> questions = form.getQuestions().stream()
                .map(question -> new QuestionResponseDto(
                        question.getId(),
                        question.getQuestionText(),
                        question.getQuestionType(),
                        question.isRequired()))
                .toList();
        return new FormResponseDto(
                form.getId(),
                form.getGame().getId(),
                form.getTitle(),
                form.getDescription(),
                questions);
    }
}
