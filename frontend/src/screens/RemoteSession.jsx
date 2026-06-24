import React, { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, PlusCircle, LogIn } from "lucide-react";
import { useGame } from "../store/gameStore";
import { Avatar } from "../components/TurnIndicator";

export function RemoteSetup() {
  const { dispatch } = useGame();

  return (
    <div className="flex-1 flex flex-col px-6 pt-12 pb-6 relative" data-testid="remote-setup-screen">
      <button
        data-testid="remote-back-btn"
        onClick={() => dispatch({ type: "GO", phase: "mode-select" })}
        className="absolute top-6 left-6 w-10 h-10 rounded-full bg-[#F3E8FF] flex items-center justify-center text-[#1A0B2E]"
      >
        <ArrowLeft size={18} />
      </button>

      <div className="text-center my-8">
        <h2 className="text-3xl font-black text-[#1A0B2E]" style={{ fontFamily: "'Outfit', sans-serif" }}>
          Play Remotely
        </h2>
        <p className="text-sm text-[#4B3B60] mt-1">Connect across separate screen views.</p>
      </div>

      <div className="flex-1 flex flex-col gap-4 justify-center">
        <button
          data-testid="remote-create-btn"
          onClick={() => dispatch({ type: "GO", phase: "remote-create" })}
          className="w-full p-5 rounded-2xl border-2 border-[#F3E8FF] bg-white text-left hover:border-[#6C3BFF] transition-all"
        >
          <div className="text-[#6C3BFF] mb-2"><PlusCircle size={24} /></div>
          <h3 className="font-bold text-[#1A0B2E]">Create New Session</h3>
          <p className="text-xs text-[#4B3B60] mt-0.5">Start a match and generate a clean invite link.</p>
        </button>

        <button
          data-testid="remote-join-btn"
          onClick={() => dispatch({ type: "GO", phase: "remote-join" })}
          className="w-full p-5 rounded-2xl border-2 border-[#F3E8FF] bg-white text-left hover:border-[#6C3BFF] transition-all"
        >
          <div className="text-[#FF3CAC] mb-2"><LogIn size={24} /></div>
          <h3 className="font-bold text-[#1A0B2E]">Join Existing Session</h3>
          <p className="text-xs text-[#4B3B60] mt-0.5">Input a shared code key sent by your partner.</p>
        </button>
      </div>
    </div>
  );
}

export function CreateSession() {
  const { state, dispatch } = useGame();

  const sessionCode = state?.remoteSession?.code ?? "------";

  return (
    <div className="flex-1 flex flex-col px-6 pt-12 pb-6 relative" data-testid="remote-create-screen">
      <div className="text-center">
        <h2 className="text-2xl font-black text-[#1A0B2E]" style={{ fontFamily: "'Outfit', sans-serif" }}>
          Your Match Code
        </h2>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center text-center my-auto">
        <div className="bg-[#F3E8FF] px-6 py-4 rounded-2xl mb-4">
          <span className="text-2xl font-mono font-black tracking-widest text-[#6C3BFF]">{sessionCode}</span>
        </div>
        <p className="text-sm text-[#4B3B60] max-w-xs mb-8">Share this code with your partner to connect devices.</p>
      </div>

      <motion.button
onClick={() => dispatch({ type: "GO", phase: "remote-lobby" })}        whileTap={{ scale: 0.97 }}
        className="w-full py-4 rounded-full bg-[#6C3BFF] text-white font-bold text-lg"
      >
        Open Lobby Screen
      </motion.button>
    </div>
  );
}

export function JoinSession() {
  const { dispatch } = useGame();
  const [code, setCode] = useState("");

  return (
    <div
      className="flex-1 flex flex-col px-6 pt-12 pb-6 relative"
      data-testid="remote-join-screen"
    >
      <div className="text-center mb-8">
        <h2
          className="text-2xl font-black text-[#1A0B2E]"
          style={{ fontFamily: "'Outfit', sans-serif" }}
        >
          Enter Match Code
        </h2>
      </div>

      <div className="flex-1 flex flex-col justify-center my-auto">
        <input
          type="text"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ENTER CODE"
          className="w-full text-center text-2xl font-mono font-black tracking-widest py-4 border-2 border-[#F3E8FF] rounded-2xl bg-white focus:outline-none focus:border-[#FF3CAC] text-[#1A0B2E]"
        />
      </div>

      <motion.button
        disabled={code.length < 4}
        onClick={() => dispatch({ type: "GO", phase: "remote-lobby" })}
        whileTap={code.length >= 4 ? { scale: 0.97 } : {}}
        className={`w-full py-4 rounded-full font-bold text-lg transition-all ${
          code.length >= 4
            ? "bg-[#FF3CAC] text-white"
            : "bg-[#F3E8FF] text-[#9CA3AF]"
        }`}
      >
        Join Session
      </motion.button>
    </div>
  );
}

export function RemoteLobby({ state, dispatch }) {
  const sessionCode = state?.remoteSession?.code || "------";
  const isHost = state?.remoteSession?.isHost || false;
  const partnerName = state?.remoteSession?.partnerName;

  return (
    <div className="screen-container">
      <div className="screen-content">
        <h2>Waiting for partner</h2>

        <div style={{ marginTop: 24 }}>
          <p>Session Code</p>
          <h1>{sessionCode}</h1>
        </div>

        <div style={{ marginTop: 24 }}>
          {partnerName ? (
            <p>{partnerName} connected</p>
          ) : (
            <p>Share the code and wait for your partner.</p>
          )}
        </div>

        {isHost && partnerName && (
          <button
            onClick={() =>
              dispatch({ type: "GO", phase: "setup" })
            }
          >
            Start Game
          </button>
        )}
      </div>
    </div>
  );
}