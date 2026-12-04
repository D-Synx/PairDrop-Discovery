import { expect } from '@playwright/test';
import { useTurnRelay } from './rtc-config.mjs';

export async function connectRtcPeers(pages, peerKey) {
    const [caller, receiver] = pages;
    await Promise.all(pages.map(page => page.evaluate(key => {
        const peer = window[key];
        peer.candidates = [];
        peer.pc.addEventListener('icecandidate', ({ candidate }) => {
            if (candidate?.candidate) peer.candidates.push(candidate.toJSON());
        });
    }, peerKey)));

    // Send SDP first, then forward candidates as they arrive. A usable relay
    // candidate can arrive while WebKit is still gathering candidates.
    const offer = await caller.evaluate(async key => {
        const { pc } = window[key];
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        return { type: offer.type, sdp: offer.sdp };
    }, peerKey);
    const answer = await receiver.evaluate(async ({ key, offer }) => {
        const { pc } = window[key];
        await pc.setRemoteDescription(offer);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        return { type: answer.type, sdp: answer.sdp };
    }, { key: peerKey, offer });
    await caller.evaluate(({ key, answer }) => window[key].pc.setRemoteDescription(answer), { key: peerKey, answer });

    const relayed = [false, false];
    await expect.poll(async () => {
        const candidates = await Promise.all(pages.map(page => page.evaluate(key => {
            return window[key].candidates.splice(0);
        }, peerKey)));
        for (const [index, batch] of candidates.entries()) {
            relayed[index] ||= batch.some(({ candidate }) => /\btyp relay\b/.test(candidate));
        }
        return Promise.all(pages.map((page, index) => page.evaluate(async ({ key, candidates }) => {
            const { pc } = window[key];
            for (const candidate of candidates) await pc.addIceCandidate(candidate);
            return window[key].channel?.readyState ?? 'absent';
        }, { key: peerKey, candidates: candidates[1 - index] })));
    }, { timeout: 15000 }).toEqual(['open', 'open']);
    if (useTurnRelay) expect(relayed).toEqual([true, true]);
}
