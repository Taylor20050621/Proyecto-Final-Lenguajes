package com.playtesting.platform.dto;

import com.playtesting.platform.entity.QuestionType;

public record AdminAnswerDto(
        Long questionId,
        String questionText,
        QuestionType questionType,
        String answer) {
}
