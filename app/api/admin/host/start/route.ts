import { NextResponse } from "next/server";
import { toAnswerText } from "@/lib/answers";
import { isAdminRequest } from "@/lib/adminRequest";
import { BUZZ_ALL_TAG } from "@/lib/buzzAll";
import { supabase } from "@/lib/supabaseServer";
import { hasTeams, teamGroups } from "@/lib/teams";
import { pickJackpots } from "@/lib/jackpot";
import { gameSettings } from "@/lib/tv/server";

export const runtime = "nodejs";

type StartRoomInput = {
  quizSetId?: unknown;
  // Gesetzt: naechste Runde im selben Raum mit denselben Spielern.
  roomCode?: unknown;
};

type QuizSetValidationQuestion = {
  category: string;
  points: number;
};

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";

  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }

  return code;
}

function validateQuizSetForBoard(questions: QuizSetValidationQuestion[]) {
  const warnings: string[] = [];
  const requiredPoints = [100, 200, 300, 400, 500];

  if (questions.length === 0) {
    return {
      isBoardValid: false,
      warnings: ["Dieses Quiz-Set enthaelt keine Fragen."],
    };
  }

  const categories = Array.from(
    new Set(questions.map((question) => question.category))
  );

  if (categories.length > 6) {
    warnings.push("Ein Quiz-Set darf maximal 6 Kategorien enthalten.");
  }

  for (const category of categories) {
    const categoryQuestions = questions.filter(
      (question) => question.category === category
    );
    const points = categoryQuestions.map((question) => question.points);
    const missingPoints = requiredPoints.filter(
      (requiredPoint) => !points.includes(requiredPoint)
    );
    const duplicatePoints = points.filter(
      (point, index) => points.indexOf(point) !== index
    );

    if (categoryQuestions.length !== 5) {
      warnings.push(
        `Kategorie "${category}" braucht exakt 5 Fragen, aktuell ${categoryQuestions.length}.`
      );
    }

    if (missingPoints.length > 0) {
      warnings.push(
        `Kategorie "${category}" fehlt: ${missingPoints.join(", ")} Punkte.`
      );
    }

    if (duplicatePoints.length > 0) {
      warnings.push(
        `Kategorie "${category}" hat doppelte Punktwerte: ${Array.from(
          new Set(duplicatePoints)
        ).join(", ")}.`
      );
    }
  }

  return {
    isBoardValid: warnings.length === 0,
    warnings,
  };
}

// Raumcode, Spieler und Gruppen bleiben; Fragen, Buzzes und Punkte beginnen neu.
async function restartRoom(code: string, values: Record<string, unknown>) {
  const { data: room, error: loadError } = await supabase
    .from("rooms")
    .select("code")
    .eq("code", code)
    .maybeSingle();

  if (loadError) return { error: loadError };
  if (!room) return { error: { message: "Raum wurde nicht gefunden." } };

  // Waehrend des Wechsels zeigt die Anzeige die Lobby.
  const { error: roomError } = await supabase
    .from("rooms")
    .update({ ...values, timer_end: 0, options_question: null })
    .eq("code", code);

  if (roomError) return { error: roomError };

  for (const table of ["buzzes", "questions"]) {
    const { error } = await supabase.from(table).delete().eq("room_code", code);
    if (error) return { error };
  }

  return supabase.from("players").update({ score: 0 }).eq("room_code", code);
}

async function openBoard(code: string) {
  const { data: players, error } = await supabase
    .from("players")
    .select("*")
    .eq("room_code", code)
    .order("created_at", { ascending: true });

  if (error) return { error };

  // Wie beim Oeffnen der Quizwand: Gruppe 1 bzw. der erste Spieler beginnt.
  const first = hasTeams(players || [])
    ? teamGroups(players || [])[0]?.members[0]
    : players?.[0];

  return supabase
    .from("rooms")
    .update({ game_state: "board", turn_player: first?.player_name || "" })
    .eq("code", code);
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json(
      { data: null, error: { message: "Nicht autorisiert." } },
      { status: 401 }
    );
  }

  let input: StartRoomInput;

  try {
    input = await request.json();
  } catch {
    return NextResponse.json(
      { data: null, error: { message: "Ungueltige Anfrage." } },
      { status: 400 }
    );
  }

  const quizSetId =
    typeof input.quizSetId === "string" ? input.quizSetId.trim() : "";

  if (!quizSetId) {
    return NextResponse.json(
      { data: null, error: { message: "Pflichtfelder fehlen." } },
      { status: 400 }
    );
  }

  const existingCode =
    typeof input.roomCode === "string" ? input.roomCode.trim() : "";

  const { data: quizSet } = await supabase
    .from("quiz_sets")
    .select("id, title, all_buzz_categories")
    .eq("id", quizSetId)
    .maybeSingle();

  const { data: questionsData, error: loadQuestionsError } = await supabase
    .from("questions")
    .select("*")
    .eq("quiz_set_id", quizSetId)
    .order("question_number", {
      ascending: true,
    });

  if (loadQuestionsError) {
    return NextResponse.json(
      { data: null, error: { message: loadQuestionsError.message } },
      { status: 500 }
    );
  }

  if (!questionsData || questionsData.length === 0) {
    return NextResponse.json(
      {
        data: null,
        error: {
          message:
            "Dieses Quiz-Set enthaelt keine Fragen. Das Quiz kann nicht gehostet werden.",
        },
      },
      { status: 400 }
    );
  }

  const quizSetValidation = validateQuizSetForBoard(
    questionsData.map((question) => ({
      category: question.category,
      points: Number(question.points),
    }))
  );

  if (!quizSetValidation.isBoardValid) {
    return NextResponse.json(
      {
        data: null,
        error: {
          message:
            "Dieses Quiz-Set ist nicht board-konform und kann nicht gehostet werden.\n\n" +
            quizSetValidation.warnings.join("\n"),
        },
      },
      { status: 400 }
    );
  }

  const poolIds = questionsData
    .map((question) => question.source_pool_question_id)
    .filter(Boolean);
  const { data: poolTags, error: poolTagsError } = poolIds.length
    ? await supabase.from("pool_questions").select("id, tags").in("id", poolIds)
    : { data: [], error: null };

  if (poolTagsError) {
    return NextResponse.json(
      { data: null, error: { message: poolTagsError.message } },
      { status: 500 }
    );
  }

  const markedIds = new Set(
    (poolTags || [])
      .filter((entry) => entry.tags?.includes(BUZZ_ALL_TAG))
      .map((entry) => entry.id)
  );
  const buzzAllCategories = Array.from(
    new Set<string>([
      ...(quizSet?.all_buzz_categories || []),
      ...questionsData
        .filter((question) => markedIds.has(question.source_pool_question_id))
        .map((question) => question.category),
    ])
  );

  const newRoomCode = existingCode || generateCode();
  const roomValues = {
    title: quizSet?.title || "Baud_iful Quizz",
    current_question: 1,
    game_state: "lobby",
    turn_player: "",
    active_player: "",
    buzz_locked: false,
    feedback: "",
    all_buzz_categories: buzzAllCategories,
  };

  const { error: roomError } = existingCode
    ? await restartRoom(existingCode, roomValues)
    : await supabase
        .from("rooms")
        .insert([{ code: newRoomCode, ...roomValues }]);

  if (roomError) {
    return NextResponse.json(
      { data: null, error: { message: roomError.message } },
      { status: 500 }
    );
  }

  // Bei jedem Spielstart neu ausgelost; die Quiz-Sets bleiben unveraendert.
  const jackpots = (await gameSettings()).jackpot
    ? pickJackpots(questionsData)
    : new Set<(typeof questionsData)[number]>();

  const copiedQuestions = questionsData.map((question, index) => ({
    is_jackpot: jackpots.has(question),
    quiz_set_id: null,
    room_code: newRoomCode,
    source_pool_question_id: question.source_pool_question_id,
    question_number: index + 1,
    category: question.category,
    points: question.points,
    question: question.question,
    solution: question.solution,
    accepted_answers: toAnswerText(question.accepted_answers),
    host_notes: question.host_notes || "",
    answer_options: question.answer_options || "",
    image_url: question.image_url || "",
    audio_url: question.audio_url || "",
    solution_audio_url: question.solution_audio_url || "",
    solution_image_url: question.solution_image_url || "",
    is_played: false,
  }));

  const { error: questionError } = await supabase
    .from("questions")
    .insert(copiedQuestions);

  if (questionError) {
    return NextResponse.json(
      { data: null, error: { message: questionError.message } },
      { status: 500 }
    );
  }

  if (existingCode) {
    // Erst jetzt, mit den neuen Fragen im Raum, geht es auf die Quizwand.
    const { error } = await openBoard(existingCode);

    if (error) {
      return NextResponse.json(
        { data: null, error: { message: error.message } },
        { status: 500 }
      );
    }
  }

  const { data: newRoomData, error: newRoomError } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", newRoomCode)
    .single();

  if (newRoomError) {
    return NextResponse.json(
      { data: null, error: { message: newRoomError.message } },
      { status: 500 }
    );
  }

  return NextResponse.json({
    data: {
      room: newRoomData,
      roomCode: newRoomCode,
      copiedQuestionCount: copiedQuestions.length,
    },
    error: null,
  });
}
