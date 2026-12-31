import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminRequest";
import { isVideoUrl } from "@/lib/media";
import { questionValue } from "@/lib/jackpot";
import { isBuzzAll } from "@/lib/buzzAll";
import { hasTeams, nextTeamTurn, sameTeam } from "@/lib/teams";
import { supabase } from "@/lib/supabaseServer";

export const runtime = "nodejs";

type HostAnswerInput = {
  action?: unknown;
  roomCode?: unknown;
};

function jsonError(message: string, status: number) {
  return NextResponse.json(
    { data: null, error: { message } },
    { status }
  );
}

async function loadRoom(roomCode: string) {
  return supabase.from("rooms").select("*").eq("code", roomCode).maybeSingle();
}

// Nur in diesen Zustaenden darf bewertet oder aufgeloest werden.
const answeringStates = ["question", "buzzing_open", "player_answering"];

// Spielreihenfolge ist die Reihenfolge des Beitritts, nicht die Rangliste.
async function loadPlayers(roomCode: string) {
  return supabase
    .from("players")
    .select("*")
    .eq("room_code", roomCode)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
}

async function loadCurrentQuestion(roomCode: string, questionNumber: number) {
  return supabase
    .from("questions")
    .select("*")
    .eq("room_code", roomCode)
    .eq("question_number", questionNumber)
    .maybeSingle();
}

async function hasNoRemainingQuestions(roomCode: string) {
  const { data, error } = await supabase
    .from("questions")
    .select("id")
    .eq("room_code", roomCode)
    .eq("is_played", false);

  if (error) {
    return { data: false, error };
  }

  return { data: (data || []).length === 0, error: null };
}

async function moveToSolution(roomCode: string, feedback: string) {
  const { data: roomData, error: roomError } = await loadRoom(roomCode);

  if (roomError) {
    return { data: null, error: roomError };
  }

  const { data: playersData, error: playersError } = await loadPlayers(roomCode);

  if (playersError) {
    return { data: null, error: playersError };
  }

  // Schon aufgeloest (z.B. Doppelklick): nichts veraendern.
  if (!answeringStates.includes(roomData?.game_state)) {
    return { data: { room: roomData, changed: false }, error: null };
  }

  const players = playersData || [];
  const turnIndex = players.findIndex(
    (player) => player.player_name === roomData.turn_player
  );
  const currentIndex = turnIndex >= 0 ? turnIndex : roomData.turn_index || 0;
  const nextIndex = players.length > 0 ? (currentIndex + 1) % players.length : 0;
  const nextPlayer = players[nextIndex];

  const nextTurn = hasTeams(players)
    ? nextTeamTurn(players, roomData.turn_player, roomData.turn_index || 0)
    : { turn_index: nextIndex, turn_player: nextPlayer?.player_name || "" };

  // Die Bedingung auf den Zustand sorgt dafuer, dass von zwei gleichzeitigen
  // Anfragen nur eine durchkommt.
  const { data, error } = await supabase
    .from("rooms")
    .update({
      game_state: "solution",
      feedback,
      timer_end: 0,
      active_player: "",
      buzz_locked: true,
      ...nextTurn,
    })
    .eq("code", roomCode)
    .in("game_state", answeringStates)
    .select("*")
    .maybeSingle();

  if (error) {
    return { data: null, error };
  }

  return { data: { room: data || roomData, changed: Boolean(data) }, error: null };
}

export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return jsonError("Nicht autorisiert.", 401);
  }

  let input: HostAnswerInput;

  try {
    input = await request.json();
  } catch {
    return jsonError("Ungueltige Anfrage.", 400);
  }

  const action = typeof input.action === "string" ? input.action : "";
  const roomCode = typeof input.roomCode === "string" ? input.roomCode.trim() : "";

  if (!action || !roomCode) {
    return jsonError("Pflichtfelder fehlen.", 400);
  }

  if (action === "show-solution") {
    const solutionResult = await moveToSolution(roomCode, "");

    if (solutionResult.error) {
      return jsonError(solutionResult.error.message, 500);
    }

    const remainingResult = await hasNoRemainingQuestions(roomCode);

    if (remainingResult.error) {
      return jsonError(remainingResult.error.message, 500);
    }

    return NextResponse.json({
      data: {
        room: solutionResult.data?.room,
        shouldClearFeedback: false,
        shouldFinishAfterDelay:
          solutionResult.data?.changed && remainingResult.data,
      },
      error: null,
    });
  }

  if (action === "mark-correct") {
    const { data: roomData, error: roomError } = await loadRoom(roomCode);

    if (roomError) {
      return jsonError(roomError.message, 500);
    }

    const answeringPlayer = roomData?.active_player || roomData?.turn_player;

    if (!answeringPlayer) {
      return jsonError("Kein Spieler ausgewaehlt.", 400);
    }

    const { data: playerData, error: playerError } = await supabase
      .from("players")
      .select("*")
      .eq("room_code", roomCode)
      .eq("player_name", answeringPlayer)
      .maybeSingle();

    if (playerError) {
      return jsonError(playerError.message, 500);
    }

    const { data: questionData, error: questionError } =
      await loadCurrentQuestion(roomCode, Number(roomData?.current_question || 0));

    if (questionError) {
      return jsonError(questionError.message, 500);
    }

    // Bei offenem Buzzer, Video und "Alle buzzern" zaehlt nur, wer gebuzzert hat.
    if (
      !roomData?.active_player &&
      (roomData?.game_state === "buzzing_open" ||
        isVideoUrl(questionData?.image_url) ||
        isBuzzAll(roomData?.all_buzz_categories, questionData?.category))
    ) {
      return jsonError("Noch hat niemand gebuzzert.", 400);
    }

    const solutionResult = await moveToSolution(roomCode, "correct");

    if (solutionResult.error) {
      return jsonError(solutionResult.error.message, 500);
    }

    if (!solutionResult.data?.changed) {
      return NextResponse.json({
        data: {
          room: solutionResult.data?.room,
          shouldClearFeedback: false,
          shouldFinishAfterDelay: false,
        },
        error: null,
      });
    }

    if (playerData && questionData) {
      const { error: scoreError } = await supabase
        .from("players")
        .update({
          score: Number(playerData.score) + questionValue(questionData),
        })
        .eq("id", playerData.id);

      if (scoreError) {
        return jsonError(
          `Punkte fuer ${answeringPlayer} konnten nicht gebucht werden: ${scoreError.message}`,
          500
        );
      }
    }

    const remainingResult = await hasNoRemainingQuestions(roomCode);

    if (remainingResult.error) {
      return jsonError(remainingResult.error.message, 500);
    }

    return NextResponse.json({
      data: {
        room: solutionResult.data.room,
        shouldClearFeedback: true,
        shouldFinishAfterDelay: remainingResult.data,
      },
      error: null,
    });
  }

  if (action === "mark-wrong") {
    const { data: roomData, error: roomError } = await loadRoom(roomCode);

    if (roomError) {
      return jsonError(roomError.message, 500);
    }

    const ignored = NextResponse.json({
      data: {
        room: roomData,
        shouldClearFeedback: false,
        shouldFinishAfterDelay: false,
      },
      error: null,
    });

    if (!answeringStates.includes(roomData?.game_state)) {
      return ignored;
    }

    // Zuerst den Buzzer oeffnen: Nur die erste von zwei gleichzeitigen Anfragen
    // findet noch denselben antwortenden Spieler und darf Punkte abziehen.
    const { data: claimedRoom, error: claimError } = await supabase
      .from("rooms")
      .update({
        game_state: "buzzing_open",
        active_player: "",
        buzz_locked: true,
        timer_end: 0,
      })
      .eq("code", roomCode)
      .eq("active_player", roomData.active_player || "")
      .in("game_state", answeringStates)
      .select("*")
      .maybeSingle();

    if (claimError) {
      return jsonError(claimError.message, 500);
    }

    if (!claimedRoom) {
      return ignored;
    }

    if (roomData.active_player) {
      const { data: playerData, error: playerError } = await supabase
        .from("players")
        .select("*")
        .eq("room_code", roomCode)
        .eq("player_name", roomData.active_player)
        .maybeSingle();

      if (playerError) {
        return jsonError(playerError.message, 500);
      }

      const { data: questionData, error: questionError } =
        await loadCurrentQuestion(roomCode, Number(roomData.current_question || 0));

      if (questionError) {
        return jsonError(questionError.message, 500);
      }

      if (playerData && questionData) {
        const { error: scoreError } = await supabase
          .from("players")
          .update({
            score:
              Number(playerData.score) -
              Math.floor(Number(questionData.points || 0) / 2),
          })
          .eq("id", playerData.id);

        if (scoreError) {
          return jsonError(scoreError.message, 500);
        }
      }

      const { error: deleteBuzzError } = await supabase
        .from("buzzes")
        .delete()
        .eq("room_code", roomCode)
        .eq("question_number", roomData.current_question)
        .eq("player_name", roomData.active_player);

      if (deleteBuzzError) {
        return jsonError(deleteBuzzError.message, 500);
      }

      const { error: insertBuzzError } = await supabase.from("buzzes").insert([
        {
          room_code: roomCode,
          question_number: roomData.current_question,
          player_name: roomData.active_player,
          is_blocked: true,
        },
      ]);

      if (insertBuzzError) {
        return jsonError(insertBuzzError.message, 500);
      }

      // Weitere Buzzes derselben Gruppe verfallen mit.
      const { data: players, error: playersError } = await loadPlayers(roomCode);

      if (playersError) {
        return jsonError(playersError.message, 500);
      }

      const teammates = (players || [])
        .map((player) => player.player_name)
        .filter((name) => sameTeam(players || [], name, roomData.active_player));

      const { error: teamBuzzError } = await supabase
        .from("buzzes")
        .delete()
        .eq("room_code", roomCode)
        .eq("question_number", roomData.current_question)
        .eq("is_blocked", false)
        .in("player_name", teammates);

      if (teamBuzzError) {
        return jsonError(teamBuzzError.message, 500);
      }
    }

    // Der schnellste Angestellte ist als Naechster dran.
    const { data: queue, error: queueError } = await supabase
      .from("buzzes")
      .select("player_name")
      .eq("room_code", roomCode)
      .eq("question_number", roomData.current_question)
      .eq("is_blocked", false)
      .order("created_at", { ascending: true });

    if (queueError) {
      return jsonError(queueError.message, 500);
    }

    const nextInLine = queue?.[0]?.player_name || "";

    const { data, error } = await supabase
      .from("rooms")
      .update({
        ...(nextInLine
          ? { game_state: "player_answering", active_player: nextInLine }
          : {}),
        buzz_locked: Boolean(nextInLine),
        feedback: "wrong",
      })
      .eq("code", roomCode)
      .select("*")
      .maybeSingle();

    if (error) {
      return jsonError(error.message, 500);
    }

    return NextResponse.json({
      data: {
        room: data,
        shouldClearFeedback: true,
        shouldFinishAfterDelay: false,
      },
      error: null,
    });
  }

  return jsonError("Aktion ist ungueltig.", 400);
}
