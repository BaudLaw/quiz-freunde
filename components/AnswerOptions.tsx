import { splitAnswerOptions } from "@/lib/answerOptions";

export default function AnswerOptions({ value }: { value: unknown }) {
  const options = splitAnswerOptions(value);

  if (options.length === 0) return null;

  return (
    <div className="mx-auto mt-6 grid w-full max-w-5xl grid-cols-2 gap-3">
      {options.map((option, index) => (
        <div
          key={index}
          className="answer-option rounded-2xl border-4 border-yellow-400/60 bg-slate-900 px-5 py-3 text-left text-3xl font-black"
        >
          <span className="text-yellow-400">
            {String.fromCharCode(65 + index)}
          </span>{" "}
          {option}
        </div>
      ))}
    </div>
  );
}
