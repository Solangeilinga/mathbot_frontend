// Analyse un sujet BEPC transcrit en texte sans supposer qu'il est uniquement en QCM.
// Le texte original reste conservé pour la correction IA et pour l'affichage de secours.

const cleanLine = (line) => line.replace(/\u00a0/g, " ").trim();

function parsePoints(value) {
  if (!value) return null;
  const match = value.match(/([0-9]+(?:[.,][0-9]+)?)/);
  return match ? Number(match[1].replace(",", ".")) : null;
}

function parseDuration(text) {
  const match = text.match(/dur[eé]e\s*:\s*(\d+)\s*(h|heure|heures|min|minutes?)/i);
  if (!match) return 2 * 60 * 60;
  const amount = Number(match[1]);
  return /min/i.test(match[2]) ? amount * 60 : amount * 60 * 60;
}

function parseTotalPoints(text) {
  const match = text.match(/(?:PREMI[EÈ]RE|DEUXI[EÈ]ME|SECONDE)\s+PARTIE\s*:?\s*\((\d+(?:[.,]\d+)?)\s*points?\)/i);
  return match ? Number(match[1].replace(",", ".")) : null;
}

function isPartHeading(line) {
  return /^(?:PREMI[EÈ]RE|DEUXI[EÈ]ME|SECONDE)\s+PARTIE\b|^PARTIE\s+[A-Z]\b/i.test(line);
}

function isExerciseHeading(line) {
  return /^(?:EXERCICE|PROBL[EÈ]ME)\s+\d+\b/i.test(line);
}

function isSectionHeading(line) {
  return /^(?:[IVXLCDM]+\s*[.)]|[IVXLCDM]+\s*[-–—])\s*(?:ACTIVIT[EÉ]S?|QUESTIONS?|APPLICATIONS?|G[EÉ]OM[EÉ]TRIQUES?|NUM[EÉ]RIQUES?)?/i.test(line);
}

function questionMatch(line) {
  return line.match(/^(\d{1,2}(?:\.\d{1,2})*)(?:\s*°\s*\)|\s*[.)]|\s*[-:])\s*(.*)$/);
}

function optionMatch(line) {
  return line.match(/^([a-d])[.)]\s+(.+)$/i);
}

function finaliseQuestion(question) {
  if (!question) return null;
  const options = question.optionCandidates;
  const distinct = new Set(options.map((option) => option.letter));
  // Les sous-questions a)/b) des exercices ne sont pas des QCM.
  // Les QCM des sujets BEPC sont identifiés par au moins trois choix distincts.
  const isMultipleChoice = distinct.size >= 3 && !question.startsWithSubpart;
  let text = question.textLines.join(" ").replace(/\s+/g, " ").trim();
  if (!isMultipleChoice && options.length) {
    text = [text, ...options.map((option) => `${option.letter}) ${option.text}`)]
      .filter(Boolean).join(" ");
  }
  return {
    id: question.id,
    number: question.number,
    text,
    points: question.points,
    type: isMultipleChoice ? "choice" : "written",
    options: isMultipleChoice ? options : [],
  };
}

export function parseExamSubject(rawText = "") {
  const lines = String(rawText).split(/\r?\n/).map(cleanLine);
  const exam = {
    durationSeconds: parseDuration(rawText),
    coefficient: (rawText.match(/coefficient\s*:\s*([0-9]+)/i) || [])[1] || null,
    totalPoints: null,
    parts: [],
    questions: [],
    originalText: String(rawText),
  };

  let currentPart = null;
  let currentExercise = null;
  let currentSection = null;
  let currentQuestion = null;
  let questionId = 0;
  let preamble = [];

  const flushQuestion = () => {
    const question = finaliseQuestion(currentQuestion);
    if (question) {
      exam.questions.push(question);
      if (currentExercise) currentExercise.questions.push(question);
      else if (currentSection) currentSection.questions.push(question);
      else if (currentPart) currentPart.questions.push(question);
    }
    currentQuestion = null;
  };

  const ensurePart = () => {
    if (!currentPart) {
      currentPart = { title: "Sujet", points: null, sections: [], exercises: [], questions: [], instructions: [] };
      exam.parts.push(currentPart);
    }
    return currentPart;
  };

  for (const line of lines) {
    if (!line || /^[━═─_\-]{4,}$/.test(line)) continue;

    if (isPartHeading(line)) {
      flushQuestion();
      currentExercise = null;
      currentSection = null;
      const points = parsePoints(line);
      currentPart = { title: line, points, sections: [], exercises: [], questions: [], instructions: [] };
      exam.parts.push(currentPart);
      if (points !== null) exam.totalPoints = (exam.totalPoints || 0) + points;
      continue;
    }

    if (isExerciseHeading(line)) {
      flushQuestion();
      const part = ensurePart();
      currentExercise = { title: line, questions: [], instructions: [] };
      currentSection = null;
      part.exercises.push(currentExercise);
      continue;
    }

    if (isSectionHeading(line)) {
      flushQuestion();
      currentExercise = null;
      const part = ensurePart();
      currentSection = { title: line, questions: [] };
      part.sections.push(currentSection);
      continue;
    }

    const qMatch = questionMatch(line);
    if (qMatch) {
      flushQuestion();
      ensurePart();
      const body = qMatch[2].trim();
      const points = parsePoints(body.match(/\(([^)]*\bpts?\.?\s*)\)\s*$/i)?.[1]);
      const strippedBody = body.replace(/\s*\([^)]*\bpts?\.?\s*\)\s*$/i, "").trim();
      currentQuestion = {
        id: ++questionId,
        number: qMatch[1],
        textLines: strippedBody ? [strippedBody] : [],
        startsWithSubpart: /^[a-d][.)]\\s+/i.test(strippedBody),
        points,
        optionCandidates: [],
        partTitle: currentPart?.title || "Sujet",
        groupTitle: currentExercise?.title || currentSection?.title || null,
        groupInstructions: currentExercise?.instructions || [],
        partInstructions: currentPart?.instructions || [],
      };
      continue;
    }

    const optMatch = optionMatch(line);
    if (optMatch && currentQuestion) {
      currentQuestion.optionCandidates.push({
        letter: optMatch[1].toUpperCase(),
        text: optMatch[2].trim(),
      });
      continue;
    }

    if (currentQuestion) {
      const trailingPoints = line.match(/^\(([^)]*\bpts?\.?\s*)\)$/i);
      if (trailingPoints) {
        currentQuestion.points = parsePoints(trailingPoints[1]);
      } else {
        currentQuestion.textLines.push(line);
      }
    } else if (!currentPart) {
      preamble.push(line);
    } else if (currentExercise) {
      currentExercise.instructions.push(line);
    } else {
      const lastSection = currentPart.sections[currentPart.sections.length - 1];
      if (lastSection) lastSection.title += `\n${line}`;
      else currentPart.instructions.push(line);
    }
  }

  flushQuestion();

  // Certains sujets anciens ont des formulations qui ne suivent pas une numérotation standard.
  // Le texte original reste disponible pour ne jamais perdre une consigne.
  exam.preamble = preamble.join("\n");
  if (!exam.questions.length && String(rawText).trim()) {
    exam.parts = [];
  }
  return exam;
}
