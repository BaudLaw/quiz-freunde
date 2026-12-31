type HostAdminResponse<T> = {
  data: T | null;
  error: { message: string } | null;
};

type HostRoomActionInput = {
  action: string;
  roomCode: string;
  gameState?: string;
  playerName?: string;
  questionId?: string;
  command?: string;
  volumes?: Record<string, number>;
  show?: boolean;
  assignments?: Array<{ name: string; team: number }>;
};

type DeleteHostEditorQuestionInput = {
  id?: string;
  quizSetId?: string;
  questionNumber?: number;
};

async function runHostRoomAction(input: HostRoomActionInput) {
  const response = await fetch("/api/admin/host/room", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{ room: unknown }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Host-Aktion konnte nicht ausgefuehrt werden." },
    };
  }

  return result;
}

export async function getHostedRoomData(roomCode: string) {
  const response = await fetch(
    `/api/admin/host/room?roomCode=${encodeURIComponent(roomCode)}`
  );

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{
        room: unknown;
        players: unknown[];
        activeQuestion: unknown;
        allQuestions: unknown[];
        buzzes: unknown[];
      }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Raumdaten konnten nicht geladen werden." },
    };
  }

  return result;
}

export async function resetHostedRoom(roomCode: string) {
  const response = await fetch("/api/admin/host/reset", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ roomCode }),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{ roomCode: string }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Spiel konnte nicht zurueckgesetzt werden." },
    };
  }

  return result;
}

export async function setHostedGameState(roomCode: string, gameState: string) {
  return runHostRoomAction({
    action: "set-game-state",
    roomCode,
    gameState,
  });
}

export async function setHostedTurnPlayer(roomCode: string, playerName: string) {
  return runHostRoomAction({
    action: "set-turn-player",
    roomCode,
    playerName,
  });
}

export async function openHostedBoard(roomCode: string) {
  return runHostRoomAction({
    action: "open-board",
    roomCode,
  });
}

export async function selectHostedQuestion(
  roomCode: string,
  questionId: string
) {
  return runHostRoomAction({
    action: "select-question",
    roomCode,
    questionId,
  });
}

export async function assignHostedBuzzAnswer(
  roomCode: string,
  playerName: string
) {
  return runHostRoomAction({
    action: "assign-buzz-answer",
    roomCode,
    playerName,
  });
}

export async function controlHostedMedia(
  roomCode: string,
  command: "play" | "pause" | "restart"
) {
  return runHostRoomAction({
    action: "media-control",
    roomCode,
    command,
  });
}

export async function showHostedOptions(roomCode: string, show: boolean) {
  return runHostRoomAction({ action: "show-options", roomCode, show });
}

export async function setHostedTeams(
  roomCode: string,
  assignments: Array<{ name: string; team: number }>
) {
  return runHostRoomAction({ action: "set-teams", roomCode, assignments });
}

export async function setHostedVolumes(
  roomCode: string,
  volumes: Record<string, number>
) {
  return runHostRoomAction({ action: "set-volumes", roomCode, volumes });
}

export async function clearHostedFeedback(roomCode: string) {
  return runHostRoomAction({
    action: "clear-feedback",
    roomCode,
  });
}

export async function finishHostedRoom(roomCode: string) {
  return runHostRoomAction({
    action: "finish-room",
    roomCode,
  });
}

export async function startHostedTimer(roomCode: string) {
  return runHostRoomAction({
    action: "start-timer",
    roomCode,
  });
}

export async function startHostedQuiz(quizSetId: string, roomCode?: string) {
  const response = await fetch("/api/admin/host/start", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ quizSetId, roomCode }),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{
        room: unknown;
        roomCode: string;
        copiedQuestionCount: number;
      }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Quiz konnte nicht gestartet werden." },
    };
  }

  return result;
}

async function runHostAnswerAction(action: string, roomCode: string) {
  const response = await fetch("/api/admin/host/answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ action, roomCode }),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{
        room: unknown;
        shouldClearFeedback: boolean;
        shouldFinishAfterDelay: boolean;
      }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Antwort-Aktion konnte nicht ausgefuehrt werden." },
    };
  }

  return result;
}

export async function markHostedCorrect(roomCode: string) {
  return runHostAnswerAction("mark-correct", roomCode);
}

export async function markHostedWrong(roomCode: string) {
  return runHostAnswerAction("mark-wrong", roomCode);
}

export async function showHostedSolution(roomCode: string) {
  return runHostAnswerAction("show-solution", roomCode);
}

export async function saveHostQuizEditor(
  quizSetId: string,
  questions: unknown[]
) {
  const response = await fetch("/api/admin/host/editor", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ quizSetId, questions }),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{ savedCount: number }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Quiz konnte nicht gespeichert werden." },
    };
  }

  return result;
}

export async function deleteHostEditorQuestion(
  input: DeleteHostEditorQuestionInput
) {
  const response = await fetch("/api/admin/host/editor", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<null>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Frage konnte nicht geloescht werden." },
    };
  }

  return result;
}

export async function importHostQuizSet(title: string, questions: unknown[]) {
  const response = await fetch("/api/admin/host/import", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title, questions }),
  });

  const result = (await response.json().catch(() => null)) as
    | HostAdminResponse<{
        quizSet: { id: string; title: string };
        insertedCount: number;
      }>
    | null;

  if (!result) {
    return {
      data: null,
      error: { message: "Quiz konnte nicht importiert werden." },
    };
  }

  return result;
}
