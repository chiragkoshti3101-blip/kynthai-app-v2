'use client';

/**
 * VideoCall — full-screen WebRTC video call with REST-based signaling.
 * - Uses free P2P via public STUN; optional TURN via env.
 * - Polls /api/webrtc-signaling for offer/answer/ice-candidate.
 */

import * as React from 'react';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { logger } from '@/lib/logger';

interface VideoCallProps {
  roomName: string;
  displayName?: string;
  identity?: string;
  patientId?: string;
  onEndCall?: () => void;
  role?: 'doctor' | 'patient';
}

interface PeerState {
  connected: boolean;
  userId?: string;
  name?: string;
}

const CONSENT_VERSION = '2026-11-21';

export function VideoCall({
  roomName,
  displayName = 'Kynthai User',
  identity,
  patientId,
  onEndCall,
  role = 'patient',
}: VideoCallProps) {
  const localVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const pcRef = React.useRef<RTCPeerConnection | null>(null);
  const localStreamRef = React.useRef<MediaStream | null>(null);
  const remoteStreamRef = React.useRef<MediaStream | null>(null);
  const iceCandidatesBuffer = React.useRef<RTCIceCandidate[]>([]);
  const lastMsgIdRef = React.useRef<string | undefined>(undefined);
  const pollTimerRef = React.useRef<number | null>(null);
  const statsTimerRef = React.useRef<number | null>(null);
  const endedRef = React.useRef(false);
  const restartingRef = React.useRef(false);
  const peerConnectedRef = React.useRef(false);
  const seenChatIdsRef = React.useRef<Set<string>>(new Set());

  // ICE servers are fetched from the authenticated /api/turn-credentials
  // endpoint — TURN credentials are never shipped in the client bundle
  // (previously NEXT_PUBLIC_TURN_* were inlined into the JS for anyone to
  // extract and abuse). STUN-only is the offline/dev fallback.
  const [iceServers, setIceServers] = React.useState<RTCIceServer[]>([
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ]);

  const [peer, setPeer] = React.useState<PeerState>({ connected: false });
  const [muted, setMuted] = React.useState(false);
  const [videoOn, setVideoOn] = React.useState(true);
  const [callStartedAt] = React.useState<number>(Date.now());
  const [elapsed, setElapsed] = React.useState('00:00');
  const [error, setError] = React.useState<string | null>(null);
  const [joining, setJoining] = React.useState(true);
  const [consentGiven, setConsentGiven] = React.useState(false);
  const [showConsent, setShowConsent] = React.useState(true);
  const [reconnecting, setReconnecting] = React.useState(false);
  const [remoteJoined, setRemoteJoined] = React.useState(false);
  const [chatOpen, setChatOpen] = React.useState(false);
  const [chatInput, setChatInput] = React.useState('');
  const [chatLog, setChatLog] = React.useState<Array<{ from: string; text: string }>>([]);
  const [recordingConsent, setRecordingConsent] = React.useState(false);
  const [postCall, setPostCall] = React.useState(false);
  const [postCallRating, setPostCallRating] = React.useState(0);
  const [postCallNote, setPostCallNote] = React.useState('');
  const [noShowPrompt, setNoShowPrompt] = React.useState(false);
  const [iceTestResult, setIceTestResult] = React.useState<string | null>(null);
  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([]);
  const [selectedVideoDevice, setSelectedVideoDevice] = React.useState<string>('');
  const [selectedAudioDevice, setSelectedAudioDevice] = React.useState<string>('');
  const [previewStream, setPreviewStream] = React.useState<MediaStream | null>(null);
  const [screenSharing, setScreenSharing] = React.useState(false);
  const [captionsOn, setCaptionsOn] = React.useState(false);
  const [captionText, setCaptionText] = React.useState('');
  const [emergency, setEmergency] = React.useState(false);
  const [cameraOffOnJoin, setCameraOffOnJoin] = React.useState(false);
  const [triageFlags, setTriageFlags] = React.useState<Record<string, boolean>>({
    chestPain: false,
    breathing: false,
    stroke: false,
    seizure: false,
    bleeding: false,
    selfHarm: false,
  });
  const [triageAck, setTriageAck] = React.useState(false);
  const [micLevel, setMicLevel] = React.useState(0);
  const previewVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const wasConnectedRef = React.useRef(false);
  const recorderRef = React.useRef<MediaRecorder | null>(null);
  const recognitionRef = React.useRef<any>(null);
  const recordedChunksRef = React.useRef<Blob[]>([]);
  const noShowTimerRef = React.useRef<number | null>(null);

  const stopAllTracks = React.useCallback(() => {
    localStreamRef.current?.getTracks().forEach(t => t.stop());
    remoteStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    remoteStreamRef.current = null;
  }, []);

  const postSignal = React.useCallback(
    async (type: string, payload: Record<string, unknown>) => {
      try {
        const res = await fetch('/api/webrtc-signaling', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentId: roomName,
            role,
            userId: identity || 'unknown',
            userName: displayName,
            type,
            payload,
          }),
        });
        if (!res.ok) {
          // The server gates joining on the patient's identity level. Swallowing
          // this left the call stuck on "joining" with no explanation.
          const body = await res.json().catch(() => null);
          if (res.status === 403 && body?.code === 'IDENTITY_VERIFICATION_REQUIRED') {
            setError('Verify your email address before joining this consultation.');
          }
        }
      } catch (e) {
        logger.phiSafeError(e, 'VideoCall');
      }
    },
    [roomName, role, identity, displayName]
  );

  const buildPeerConnection = React.useCallback(() => {
    const pc = new RTCPeerConnection({ iceServers });

    pc.ontrack = event => {
      const stream = event.streams[0]!;
      remoteStreamRef.current = stream;
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = stream;
      peerConnectedRef.current = true;
      setPeer({ connected: true, userId: stream.id });
    };

    pc.onicecandidate = (event: RTCPeerConnectionIceEvent) => {
      if (event.candidate) {
        void postSignal('ice-candidate', { candidate: event.candidate.toJSON() });
      }
    };

    pc.onicegatheringstatechange = () => {
      logger.info('[VideoCall] iceGatheringState:', pc.iceGatheringState);
    };
    pc.oniceconnectionstatechange = () => {
      logger.info('[VideoCall] iceConnectionState:', pc.iceConnectionState);
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        peerConnectedRef.current = true;
        setReconnecting(false);
        setPeer(p => ({ ...p, connected: true }));
      } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        peerConnectedRef.current = false;
        setPeer({ connected: false });
        setReconnecting(true);
        // Only the patient (sole initiator) renegotiates; the doctor waits
        // for the new offer to arrive over signaling.
        if (role !== 'doctor' && !restartingRef.current && pcRef.current === pc) {
          restartingRef.current = true;
          void (async () => {
            try {
              const offer = await pc.createOffer({ iceRestart: true });
              await pc.setLocalDescription(offer);
              await postSignal('offer', { sdp: pc.localDescription });
            } catch (e) {
              logger.phiSafeError(e, 'VideoCall.restartIce');
            } finally {
              restartingRef.current = false;
            }
          })();
        }
      }
    };

    return pc;
  }, [iceServers, postSignal]);

  const teardown = React.useCallback(() => {
    endedRef.current = true;
    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    if (statsTimerRef.current) window.clearInterval(statsTimerRef.current);
    try {
      pcRef.current?.close();
    } catch (e) {
      logger.phiSafeError(e, 'VideoCall.closePeerConnection');
    }
    stopAllTracks();
    peerConnectedRef.current = false;
    wasConnectedRef.current = false;
    setPeer({ connected: false });
    setJoining(true);
    setShowConsent(true);
    setConsentGiven(false);
    setReconnecting(false);
    setRemoteJoined(false);
    setChatOpen(false);
    setError(null);
    try {
      void postSignal('leave', {});
    } catch {
      // cleanup only — never block UI teardown on signaling errors
    }
    // Reset rejoin state so the consent screen can start a fresh call.
    endedRef.current = false;
    lastMsgIdRef.current = undefined;
    seenChatIdsRef.current = new Set();
    onEndCall?.();
  }, [onEndCall, stopAllTracks, postSignal]);

  const handleEnd = React.useCallback(() => {
    endedRef.current = true;
    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    if (statsTimerRef.current) window.clearInterval(statsTimerRef.current);
    if (noShowTimerRef.current) window.clearTimeout(noShowTimerRef.current);
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      pcRef.current?.close();
    } catch (e) {
      logger.phiSafeError(e, 'VideoCall.closePeerConnection');
    }
    stopAllTracks();
    // Capture connection outcome before clearing refs so finishCall can audit.
    wasConnectedRef.current = peerConnectedRef.current;
    peerConnectedRef.current = false;
    setPeer({ connected: false });
    setJoining(true);
    setShowConsent(false);
    setReconnecting(false);
    setRemoteJoined(false);
    setChatOpen(false);
    // Download recording if consented (client-side only).
    try {
      if (recorderRef.current && recordedChunksRef.current.length) {
        recorderRef.current.stop();
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kynthai-recording-${roomName}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      logger.phiSafeError(e, 'VideoCall.recordingDownload');
    }

    // Recording download already handled above; call-evidence is recorded on
    // "Done" (finishCall) so the post-call rating + note can be persisted.
    setPostCall(true);
  }, [stopAllTracks, roomName, callStartedAt]);

  const finishCall = React.useCallback(() => {
    const duration = Math.floor((Date.now() - callStartedAt) / 1000);
    // Persist call evidence + post-call closure data (best-effort).
    if (wasConnectedRef.current) {
      void fetch('/api/call-evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          appointmentId: roomName,
          outcome: 'both_joined',
          callDurationSeconds: duration,
          recordingConsented: recordingConsent,
          consentVersion: CONSENT_VERSION,
          rating: postCallRating || undefined,
          note: postCallNote.trim() || undefined,
        }),
      }).catch(() => {});
    }
    // Doctor-side: persist rating + note as a clinical note for the patient.
    // Resolve patientId from the prop, falling back to an appointment lookup
    // so the POST still works when the dashboard payload omitted it.
    if (role === 'doctor' && (postCallRating || postCallNote.trim())) {
      void (async () => {
        let resolvedPatientId = patientId;
        if (!resolvedPatientId) {
          try {
            const res = await fetch('/api/appointments');
            if (res.ok) {
              const data = await res.json();
              const list = Array.isArray(data) ? data : data?.appointments ?? [];
              const appt = list.find((a: any) => String(a?.id) === String(roomName));
              resolvedPatientId = appt?.patientId ? String(appt.patientId) : undefined;
            }
          } catch {
            // best-effort
          }
        }
        if (!resolvedPatientId) return; // skip cleanly when unavailable
        const content = [
          postCallRating ? `Consultation rating: ${postCallRating}/5` : null,
          postCallNote.trim() ? `Note: ${postCallNote.trim()}` : null,
          `Call duration: ${duration}s`,
        ]
          .filter(Boolean)
          .join('\n');
        try {
          await fetch('/api/doctors/notes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ patientId: resolvedPatientId, content, type: 'consultation' }),
          });
        } catch {
          // best-effort
        }
      })();
    }
    wasConnectedRef.current = false;
    setPostCall(false);
    teardown();
  }, [teardown, roomName, callStartedAt, recordingConsent, postCallRating, postCallNote, role, patientId]);

  const poll = React.useCallback(async () => {
    if (endedRef.current) return;
    try {
      const url = `/api/webrtc-signaling?appointmentId=${encodeURIComponent(roomName)}&afterId=${encodeURIComponent(lastMsgIdRef.current || '')}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      const messages =
        (
          data as {
            messages?: Array<{
              id?: string;
              type?: string;
              payload?: Record<string, unknown>;
              role?: string;
            }>;
          }
        ).messages || [];
      if (!messages.length) return;
      if (messages.some(m => m.role && m.role !== role)) setRemoteJoined(true);

      // The server returns newest-first. Apply oldest-first so a peer's offer is
      // handled before the ICE candidates that follow it, and advance the cursor
      // to the newest id — otherwise every poll replayed the whole room and the
      // client kept rolling back its own SDP, so no connection ever stabilised.
      const newestId = messages[0]?.id;
      const ordered = [...messages].reverse();

      for (const msg of ordered) {
        if (msg.type === 'offer' && msg.role !== role && pcRef.current) {
          const pc = pcRef.current;
          if (pc.signalingState === 'have-local-offer') {
            await pc.setLocalDescription({ type: 'rollback' });
          }
          await pc.setRemoteDescription(
            new RTCSessionDescription(msg.payload?.sdp as RTCSessionDescriptionInit)
          );
          for (const c of iceCandidatesBuffer.current) {
            try {
              await pc.addIceCandidate(c);
            } catch (e) {
              logger.phiSafeError(e, 'VideoCall.addIceCandidate');
            }
          }
          iceCandidatesBuffer.current = [];
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await postSignal('answer', { sdp: pc.localDescription });
        } else if (msg.type === 'answer' && pcRef.current) {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(msg.payload?.sdp as RTCSessionDescriptionInit)
          );
          for (const c of iceCandidatesBuffer.current) {
            try {
              await pcRef.current!.addIceCandidate(c);
            } catch (e) {
              logger.phiSafeError(e, 'VideoCall.addIceCandidate');
            }
          }
          iceCandidatesBuffer.current = [];
        } else if (msg.type === 'ice-candidate' && pcRef.current) {
          try {
            await pcRef.current.addIceCandidate(
              new RTCIceCandidate(msg.payload?.candidate as RTCIceCandidateInit)
            );
          } catch (e) {
            logger.phiSafeError(e, 'VideoCall');
          }
        } else if (msg.type === 'chat') {
          const text = String(msg.payload?.text ?? '');
          if (!text) continue;
          if (msg.id && seenChatIdsRef.current.has(msg.id)) continue;
          if (msg.id) seenChatIdsRef.current.add(msg.id);
          setChatLog(l => [...l, { from: String(msg.role ?? 'peer'), text }]);
          const redFlags = /chest pain|suicid|self-harm|can't breathe|cannot breathe|stroke|seizure|unconscious/i;
          if (redFlags.test(text)) setEmergency(true);
        } else if (msg.type === 'leave') {
          handleEnd();
          return;
        }
      }
      if (newestId) lastMsgIdRef.current = newestId;
    } catch (e) {
      logger.phiSafeError(e, 'VideoCall');
    }
  }, [roomName, role, postSignal, handleEnd]);

  React.useEffect(() => {
    if (showConsent || !consentGiven || endedRef.current) return;

    let cancelled = false;

    async function init() {
      try {
        const videoConstraints: MediaTrackConstraints = {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user',
        };
        if (selectedVideoDevice) videoConstraints.deviceId = { exact: selectedVideoDevice };
        const audioConstraints: MediaTrackConstraints = {
          echoCancellation: true,
          noiseSuppression: true,
        };
        if (selectedAudioDevice) audioConstraints.deviceId = { exact: selectedAudioDevice };
        const stream = await navigator.mediaDevices.getUserMedia({
          video: videoConstraints,
          audio: audioConstraints,
        });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        localStreamRef.current = stream;
        if (cameraOffOnJoin) {
          stream.getVideoTracks().forEach(t => (t.enabled = false));
          setVideoOn(false);
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;

        if (recordingConsent && typeof MediaRecorder !== 'undefined') {
          try {
            recordedChunksRef.current = [];
            const recorder = new MediaRecorder(stream);
            recorder.ondataavailable = e => {
              if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data);
            };
            recorder.start(1000);
            recorderRef.current = recorder;
          } catch (e) {
            logger.phiSafeError(e, 'VideoCall.MediaRecorder');
          }
        }

        const pc = buildPeerConnection();
        pcRef.current = pc;
        stream.getTracks().forEach(track => pc.addTrack(track, stream));

        // One initiator: the patient always offers, the doctor answers. When
        // both sides offered they collided (glare), rolled each other back and
        // never reached a matching SDP pair. Joining order does not matter — a
        // doctor who arrives first just waits for the patient's offer.
        // Do NOT wait for a stable signaling state after setting the offer:
        // `have-local-offer` is not stable, so that wait always timed out and
        // the offer was never posted at all.
        if (role !== 'doctor') {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await postSignal('offer', { sdp: pc.localDescription });
        }
        setJoining(false);
        setReconnecting(false);

        pollTimerRef.current = window.setInterval(poll, 800);

        // No-show prompt if nobody connects within 15 minutes.
        noShowTimerRef.current = window.setTimeout(() => {
          if (!endedRef.current && !pcRef.current?.connectionState?.includes('connected')) {
            setNoShowPrompt(true);
          }
        }, 15 * 60 * 1000);

        // Lightweight call-quality telemetry (PHI-safe: only aggregate stats).
        statsTimerRef.current = window.setInterval(async () => {
          const pc = pcRef.current;
          if (!pc) return;
          try {
            const stats = await pc.getStats();
            let rtt = 0;
            let bytesReceived = 0;
            stats.forEach(r => {
              if (r.type === 'candidate-pair' && r.state === 'succeeded') {
                rtt = r.currentRoundTripTime ?? rtt;
              }
              if (r.type === 'inbound-rtp') bytesReceived += r.bytesReceived ?? 0;
            });
            logger.info('[VideoCall:telemetry]', { rtt, bytesReceived, state: pc.connectionState });
            // Adaptive bitrate: ease off on poor networks, restore on good ones.
            try {
              const target = rtt && rtt > 0.3 ? 400_000 : 1_500_000;
              for (const s of pc.getSenders()) {
                if (s.track?.kind !== 'video') continue;
                const params = s.getParameters();
                if (params.encodings?.length) {
                  params.encodings[0].maxBitrate = target;
                  void s.setParameters(params).catch(() => {});
                }
              }
            } catch {
              // best-effort only
            }
          } catch (e) {
            logger.phiSafeError(e, 'VideoCall.telemetry');
          }
        }, 5000);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Failed to start video call');
        setJoining(false);
      }
    }

    void init();

    return () => {
      cancelled = true;
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (statsTimerRef.current) window.clearInterval(statsTimerRef.current);
    };
  }, [showConsent, consentGiven, buildPeerConnection, postSignal, poll, cameraOffOnJoin, selectedVideoDevice, selectedAudioDevice]);

  React.useEffect(() => {
    // Fetch authenticated ICE servers (may include ephemeral TURN credentials).
    // Best-effort: on failure keep the STUN fallback — calls still work for
    // most peers, only NAT-traversal-heavy ones may fail.
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/turn-credentials', {
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { iceServers?: RTCIceServer[] };
        if (data.iceServers?.length && !cancelled) {
          setIceServers(data.iceServers);
        }
      } catch {
        // keep STUN fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    // Enumerate available media devices for the pre-call lobby.
    let cancelled = false;
    (async () => {
      try {
        // Trigger permission prompt so labels are available.
        const tmp = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        tmp.getTracks().forEach(t => t.stop());
        const list = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setDevices(list);
      } catch {
        // permissions denied; leave device list empty
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Live camera/mic preview for the pre-call lobby, using the selected devices.
  React.useEffect(() => {
    if (!showConsent) {
      if (previewStream) {
        previewStream.getTracks().forEach(t => t.stop());
        setPreviewStream(null);
      }
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const videoConstraints: MediaTrackConstraints = { width: { ideal: 640 }, height: { ideal: 360 } };
        if (selectedVideoDevice) videoConstraints.deviceId = { exact: selectedVideoDevice };
        const audioConstraints: MediaTrackConstraints = { echoCancellation: true, noiseSuppression: true };
        if (selectedAudioDevice) audioConstraints.deviceId = { exact: selectedAudioDevice };
        const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraints, audio: audioConstraints });
        if (cancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }
        setPreviewStream(stream);
      } catch {
        // preview unavailable; user can still join
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showConsent, selectedVideoDevice, selectedAudioDevice]);

  // Mic level meter for the lobby preview.
  React.useEffect(() => {
    if (!previewStream) {
      setMicLevel(0);
      return;
    }
    let cancelled = false;
    let raf = 0;
    let audioCtx: AudioContext | null = null;
    try {
      audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioCtx.createMediaStreamSource(previewStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (cancelled) return;
        analyser.getByteFrequencyData(data);
        const rms = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length) / 255;
        setMicLevel(rms);
        raf = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // AudioContext unavailable; skip meter
    }
    return () => {
      cancelled = true;
      if (raf) cancelAnimationFrame(raf);
      if (audioCtx) void audioCtx.close();
    };
  }, [previewStream]);

  // Attach preview stream to the lobby video element.
  React.useEffect(() => {
    if (previewVideoRef.current && previewStream) {
      previewVideoRef.current.srcObject = previewStream;
    }
  }, [previewStream]);

  // Live captions (best-effort, browser support varies).
  React.useEffect(() => {
    if (!captionsOn) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
      setCaptionText('');
      return;
    }
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setCaptionText('Captions not supported in this browser.');
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (e: any) => {
      let t = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        t += e.results[i][0].transcript;
      }
      setCaptionText(t.trim());
    };
    rec.onerror = () => setCaptionText('');
    try {
      rec.start();
      recognitionRef.current = rec;
    } catch {
      setCaptionText('');
    }
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  }, [captionsOn]);

  React.useEffect(() => {
    return () => {
      endedRef.current = true;
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
      if (statsTimerRef.current) window.clearInterval(statsTimerRef.current);
      if (noShowTimerRef.current) window.clearTimeout(noShowTimerRef.current);
      try {
        pcRef.current?.close();
      } catch (e) {
        logger.phiSafeError(e, 'VideoCall.closePeerConnection');
      }
      stopAllTracks();
    };
  }, [stopAllTracks]);

  React.useEffect(() => {
    const id = setInterval(() => {
      const seconds = Math.max(0, Math.floor((Date.now() - callStartedAt) / 1000));
      const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
      const ss = String(seconds % 60).padStart(2, '0');
      setElapsed(`${mm}:${ss}`);
    }, 1000);
    return () => clearInterval(id);
  }, [callStartedAt]);

  const toggleMute = React.useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getAudioTracks().forEach(t => (t.enabled = muted));
    setMuted(m => !m);
  }, [muted]);

  const toggleVideo = React.useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    stream.getVideoTracks().forEach(t => (t.enabled = !videoOn));
    setVideoOn(v => !v);
  }, [videoOn]);

  const toggleScreenShare = React.useCallback(async () => {
    const pc = pcRef.current;
    if (!pc) return;
    if (screenSharing) {
      // Stop screen share, restore camera.
      const senders = pc.getSenders().filter(s => s.track?.kind === 'video');
      const camTrack = localStreamRef.current?.getVideoTracks()[0];
      for (const s of senders) {
        if (camTrack) await s.replaceTrack(camTrack).catch(() => {});
      }
      setScreenSharing(false);
      return;
    }
    try {
      const display = await (navigator.mediaDevices as any).getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      const senders = pc.getSenders().filter(s => s.track?.kind === 'video');
      for (const s of senders) {
        await s.replaceTrack(track).catch(() => {});
      }
      track.onended = () => {
        setScreenSharing(false);
        const camTrack = localStreamRef.current?.getVideoTracks()[0];
        pc.getSenders()
          .filter(s => s.track?.kind === 'video')
          .forEach(s => {
            if (camTrack) void s.replaceTrack(camTrack);
          });
      };
      setScreenSharing(true);
    } catch (e) {
      logger.phiSafeError(e, 'VideoCall.screenShare');
    }
  }, [screenSharing]);

  if (noShowPrompt) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl">
          <h2 className="text-lg font-semibold mb-2">No one has joined yet</h2>
          <p className="text-sm text-muted-foreground mb-4">
            It has been 15 minutes without a connection. You can report a no-show or keep waiting.
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setNoShowPrompt(false)}
            >
              Keep waiting
            </Button>
            <Button
              className="flex-1 bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                const outcome = role === 'doctor' ? 'patient_no_show' : 'doctor_no_show';
                void fetch('/api/call-evidence', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ appointmentId: roomName, outcome, callDurationSeconds: 0 }),
                }).catch(() => {});
                setNoShowPrompt(false);
                handleEnd();
              }}
            >
              Report no-show
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (postCall) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl">
          <h2 className="text-lg font-semibold mb-2">Call ended</h2>
          <p className="text-sm text-muted-foreground mb-4">How was this consultation?</p>
          <div className="flex gap-1 mb-4">
            {[1, 2, 3, 4, 5].map(n => (
              <button
                key={n}
                onClick={() => setPostCallRating(n)}
                className={cn(
                  'text-2xl',
                  postCallRating >= n ? 'text-amber-400' : 'text-muted-foreground/40'
                )}
                aria-label={`Rate ${n}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea
            value={postCallNote}
            onChange={e => setPostCallNote(e.target.value)}
            placeholder="Optional note about this consultation…"
            className="w-full rounded-md border bg-background p-2 text-sm mb-4"
            rows={3}
          />
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={finishCall}>
              Done
            </Button>
            <Button
              className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
              onClick={() => {
                // Best-effort: persist a follow-up booking prompt via onEndCall.
                finishCall();
              }}
            >
              Book follow-up
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Keep the consent screen mounted until the user presses "Accept & Join".
  // Keying this on `consentGiven` used to unmount the dialog the moment the
  // checkbox was ticked, while `showConsent` stayed true — so the call screen
  // rendered and `init()` never ran, leaving both sides stuck with no media.
  if (showConsent) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md rounded-2xl bg-background p-6 shadow-2xl">
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10">
              <ShieldCheck className="h-6 w-6 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Telemedicine Consent</h2>
              <p className="text-sm text-muted-foreground">Please review before starting</p>
            </div>
          </div>

          <div className="space-y-3 text-sm text-muted-foreground mb-6">
            <p>By joining this video consultation, you agree to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>This consultation is not recorded</li>
              <li>Your health information may be shared with the consulting doctor</li>
              <li>This is not an emergency service — contact local emergency services for emergencies</li>
              <li>Prescriptions issued are valid for 30 days</li>
            </ul>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <Checkbox
              id="consent"
              checked={consentGiven}
              onCheckedChange={checked => setConsentGiven(checked === true)}
            />
            <Label htmlFor="consent" className="text-sm">
              I have read and agree to the telemedicine consent
            </Label>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <Checkbox
              id="recording-consent"
              checked={recordingConsent}
              onCheckedChange={checked => setRecordingConsent(checked === true)}
            />
            <Label htmlFor="recording-consent" className="text-sm">
              I consent to this consultation being recorded (optional)
            </Label>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <Checkbox
              id="camera-off-join"
              checked={cameraOffOnJoin}
              onCheckedChange={checked => setCameraOffOnJoin(checked === true)}
            />
            <Label htmlFor="camera-off-join" className="text-sm">
              Join with camera off (privacy)
            </Label>
          </div>

          <div className="mb-4 space-y-2">
            <Label className="text-xs text-muted-foreground">Camera</Label>
            <select
              value={selectedVideoDevice}
              onChange={e => setSelectedVideoDevice(e.target.value)}
              className="w-full rounded-md border bg-background p-2 text-sm"
            >
              <option value="">Default camera</option>
              {devices
                .filter(d => d.kind === 'videoinput')
                .map(d => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Camera'}
                  </option>
                ))}
            </select>
            <Label className="text-xs text-muted-foreground">Microphone</Label>
            <select
              value={selectedAudioDevice}
              onChange={e => setSelectedAudioDevice(e.target.value)}
              className="w-full rounded-md border bg-background p-2 text-sm"
            >
              <option value="">Default microphone</option>
              {devices
                .filter(d => d.kind === 'audioinput')
                .map(d => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Microphone'}
                  </option>
                ))}
            </select>
          </div>

          {/* Pre-call lobby preview */}
          <div className="mb-4 rounded-xl border bg-muted/30 p-3">
            <p className="text-xs font-medium mb-2">Preview</p>
            <div className="relative h-32 w-full overflow-hidden rounded-lg bg-black">
              <video
                ref={previewVideoRef}
                autoPlay
                playsInline
                muted
                className="h-full w-full -scale-x-100 object-cover"
              />
              {!previewStream && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-white/60">
                  Starting camera…
                </div>
              )}
            </div>
            <div className="mt-2">
              <p className="text-[0.6875rem] text-muted-foreground mb-1">Microphone level</p>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.round(micLevel * 100 * 2.5))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Emergency triage checklist */}
          <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
            <p className="text-xs font-semibold text-red-700 dark:text-red-300 mb-2">
              Safety check — are you experiencing any of these right now?
            </p>
            <div className="space-y-1.5 text-xs">
              {[
                { key: 'chestPain', label: 'Chest pain or pressure' },
                { key: 'breathing', label: 'Difficulty breathing' },
                { key: 'stroke', label: 'Stroke signs (face droop, arm weakness, speech trouble)' },
                { key: 'seizure', label: 'Seizure or loss of consciousness' },
                { key: 'bleeding', label: 'Severe bleeding or injury' },
                { key: 'selfHarm', label: 'Thoughts of self-harm or suicide' },
              ].map(item => (
                <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!triageFlags[item.key]}
                    onChange={e =>
                      setTriageFlags(prev => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-3.5 w-3.5"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
            {Object.values(triageFlags).some(Boolean) && (
              <div className="mt-3 rounded-lg bg-red-600/90 p-3 text-white">
                <p className="text-xs font-semibold">This may be an emergency</p>
                <p className="text-[0.6875rem] opacity-90 mt-1">
                  If you are in immediate danger, call your local emergency number now.
                </p>
                <div className="mt-2 flex gap-2">
                  <a
                    href="tel:911"
                    className="rounded-md bg-white/20 px-3 py-1 text-xs font-medium hover:bg-white/30"
                  >
                    Call 911
                  </a>
                  <label className="flex items-center gap-1.5 text-[0.6875rem] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={triageAck}
                      onChange={e => setTriageAck(e.target.checked)}
                      className="h-3.5 w-3.5"
                    />
                    I understand and still want to join
                  </label>
                </div>
              </div>
            )}
          </div>

          <div className="mb-6">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                setIceTestResult('Testing…');
                try {
                  const pc = new RTCPeerConnection({ iceServers });
                  let count = 0;
                  pc.onicecandidate = e => {
                    if (e.candidate) count++;
                  };
                  const offer = await pc.createOffer();
                  await pc.setLocalDescription(offer);
                  await new Promise(resolve => setTimeout(resolve, 2000));
                  setIceTestResult(`ICE gathering OK — ${count} candidate(s)`);
                  pc.close();
                } catch (e) {
                  setIceTestResult(`ICE test failed: ${e instanceof Error ? e.message : String(e)}`);
                }
              }}
            >
              Test connection
            </Button>
            {iceTestResult && <p className="mt-1 text-xs text-muted-foreground">{iceTestResult}</p>}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={teardown}>
              Decline
            </Button>
            <Button
              className="flex-1 bg-gradient-to-r from-emerald-500 to-teal-600 text-white"
              disabled={
                !consentGiven ||
                (Object.values(triageFlags).some(Boolean) && !triageAck)
              }
              onClick={() => setShowConsent(false)}
            >
              Accept & Join
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-black">
      <div className="relative flex-1 overflow-hidden bg-gradient-to-br from-emerald-950 via-black to-teal-950">
        <video ref={remoteVideoRef} autoPlay playsInline className="h-full w-full object-cover" />

        {reconnecting && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-center text-white bg-black/60 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
            <p className="text-sm font-medium">Reconnecting…</p>
            <p className="text-xs opacity-60">Trying to restore the connection</p>
          </div>
        )}

        {emergency && (
          <div className="absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-xl border border-red-500/60 bg-red-600/90 px-4 py-3 text-center text-white shadow-2xl backdrop-blur">
            <p className="text-sm font-semibold">Possible emergency mentioned</p>
            <p className="text-xs opacity-90">If this is an emergency, call local emergency services immediately.</p>
            <div className="mt-2 flex gap-2 justify-center">
              <a
                href="tel:911"
                className="rounded-md bg-white/20 px-3 py-1 text-xs font-medium hover:bg-white/30"
              >
                Call 911
              </a>
              <button
                onClick={() => setEmergency(false)}
                className="rounded-md bg-white/10 px-3 py-1 text-xs hover:bg-white/20"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {!peer.connected && !joining && !error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center text-white">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/10 backdrop-blur">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
            </div>
            <p className="text-sm opacity-80">
              {remoteJoined ? 'They have joined — connecting…' : 'Waiting for the other person to join…'}
            </p>
            <p className="text-xs opacity-60">
              Room: <span className="font-mono">{roomName}</span>
            </p>
          </div>
        )}

        {error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-white">
            <p className="text-sm font-semibold">Could not start the call</p>
            <p className="text-xs opacity-70">{error}</p>
            <Button
              onClick={handleEnd}
              variant="outline"
              className="mt-3 border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              Close
            </Button>
          </div>
        )}

        <div className="absolute right-3 top-3 h-32 w-24 overflow-hidden rounded-xl border border-white/20 bg-black shadow-xl sm:h-40 sm:w-28">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="h-full w-full -scale-x-100 object-cover"
          />
          {!videoOn && (
            <div className="absolute inset-0 flex items-center justify-center bg-emerald-900/80 text-white">
              <VideoOff className="h-5 w-5" />
            </div>
          )}
        </div>

        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.6875rem] font-medium backdrop-blur',
              peer.connected ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-white/80'
            )}
          >
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                peer.connected ? 'bg-emerald-400' : 'bg-white/60'
              )}
            />
            {peer.connected ? 'Connected' : 'Connecting'}
          </span>
          <span className="rounded-full bg-black/40 px-2.5 py-1 text-[0.6875rem] font-mono text-white/80 backdrop-blur">
            {elapsed}
          </span>
        </div>
      </div>

      {captionText && (
        <div className="absolute bottom-24 left-1/2 z-20 -translate-x-1/2 rounded-lg bg-black/70 px-3 py-1.5 text-xs text-white backdrop-blur max-w-[80%] text-center">
          {captionText}
        </div>
      )}

      {chatOpen && (
        <div className="absolute bottom-24 left-3 right-3 z-20 max-h-60 overflow-hidden rounded-xl border border-white/20 bg-black/80 p-3 backdrop-blur sm:left-auto sm:w-80">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-medium text-white/80">Chat (accessibility)</span>
            <button className="text-xs text-white/60" onClick={() => setChatOpen(false)}>
              Close
            </button>
          </div>
          <div className="mb-2 max-h-32 overflow-y-auto text-xs text-white/90 space-y-1">
            {chatLog.length === 0 && <p className="opacity-60">No messages yet.</p>}
            {chatLog.map((m, i) => (
              <p key={i}>
                <span className="opacity-60">{m.from}:</span> {m.text}
              </p>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && chatInput.trim()) {
                  const text = chatInput.trim();
                  void postSignal('chat', { text });
                  setChatInput('');
                }
              }}
              placeholder="Type a message…"
              className="flex-1 rounded-md bg-white/10 px-2 py-1 text-xs text-white placeholder:text-white/40"
            />
          </div>
        </div>
      )}

      <div className="flex items-center justify-center gap-4 bg-black/90 px-6 py-5 backdrop-blur">
        <Button
          size="icon"
          variant="ghost"
          onClick={toggleMute}
          className={cn(
            'h-12 w-12 rounded-full border border-white/10',
            muted ? 'bg-white/10 text-white' : 'bg-white/5 text-white hover:bg-white/10'
          )}
          aria-label={muted ? 'Unmute' : 'Mute'}
          title={muted ? 'Unmute' : 'Mute'}
        >
          {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={toggleVideo}
          className={cn(
            'h-12 w-12 rounded-full border border-white/10',
            videoOn ? 'bg-white/5 text-white hover:bg-white/10' : 'bg-white/10 text-white'
          )}
          aria-label={videoOn ? 'Turn off camera' : 'Turn on camera'}
          title={videoOn ? 'Turn off camera' : 'Turn on camera'}
        >
          {videoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={toggleScreenShare}
          className={cn(
            'h-12 w-12 rounded-full border border-white/10',
            screenSharing ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/5 text-white hover:bg-white/10'
          )}
          aria-label={screenSharing ? 'Stop sharing' : 'Share screen'}
          title={screenSharing ? 'Stop sharing' : 'Share screen'}
        >
          {screenSharing ? '⏹' : '🖥'}
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={() => setCaptionsOn(c => !c)}
          className={cn(
            'h-12 w-12 rounded-full border border-white/10',
            captionsOn ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/5 text-white hover:bg-white/10'
          )}
          aria-label={captionsOn ? 'Turn off captions' : 'Turn on captions'}
          title={captionsOn ? 'Turn off captions' : 'Turn on captions'}
        >
          CC
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={() => setChatOpen(o => !o)}
          className="h-12 w-12 rounded-full border border-white/10 bg-white/5 text-white hover:bg-white/10"
          aria-label="Open chat"
          title="Open chat"
        >
          💬
        </Button>

        <Button
          size="icon"
          variant="ghost"
          onClick={handleEnd}
          className="h-12 w-12 rounded-full border border-red-500/40 bg-red-500/20 text-red-200 hover:bg-red-500/30"
          aria-label="End call"
          title="End call"
        >
          <PhoneOff className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}
