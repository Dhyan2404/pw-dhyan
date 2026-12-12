// ==UserScript==
// @name         StudyParcham Fast Native Player Companion
// @namespace    https://studyparcham.in/
// @version      50.0
// @description  Ultra-lightweight companion for StudyParcham /player: keeps native HLS/Shaka/YouTube video playback 100% intact for smooth performance on lower-spec Android devices, while adding PDF/Video download buttons and Watch History sync.
// @match        *://*.studyparcham.in/*
// @run-at       document-start
// ==/UserScript==

(function () {
    'use strict';

    const pName = (window.location.pathname || '').toLowerCase();
    const pHref = (window.location.href || '').toLowerCase();
    const isPlayer = pName.includes('/player') ||
        pName.includes('/watch') ||
        pHref.includes('/player?') ||
        pHref.includes('player.html') ||
        pHref.includes('/watch?');
    if (!isPlayer) return;

    if (window.__spPlayerCompanionLoaded) return;
    window.__spPlayerCompanionLoaded = true;

    // 1. Ensure player route never hits lock screen or alert popups
    try {
        window.alert = function () {};
        window.confirm = function () { return true; };
        window.prompt = function () { return null; };
        localStorage.setItem('pw_system_off', 'true');
        localStorage.setItem('pw_system_off_time', String(Date.now()));
        localStorage.setItem('pw_access_key', 'FREE_ACCESS');
        localStorage.setItem('pw_key_expires', '9999999999999');
    } catch (_) {}

    // 2. Notify Android shell that lecture player is active
    try {
        if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.onLecturePlayerDetected) {
            window.AndroidPlayerBridge.onLecturePlayerDetected(true);
        }
    } catch (_) {}

    function getCleanLectureTitle() {
        const params = new URLSearchParams(window.location.search);
        const raw = document.getElementById('video-title')?.textContent?.trim() ||
            params.get('title') ||
            document.title ||
            'Lecture';
        return raw.replace(/Pw Player/gi, '').trim() || 'Lecture';
    }

    // 3. Download lecture PDF notes via StudyParcham ParchamCore API
    async function downloadLectureNotes(btn) {
        const oldHtml = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        try {
            const params = new URLSearchParams(window.location.search);
            const batchId = params.get('batchId') || '';
            const subjectId = params.get('subjectId') || '';
            const scheduleId = params.get('schId') || params.get('lectureId') || params.get('videoId') || params.get('childId') || params.get('ChildId') || '';
            if (!batchId || !scheduleId || typeof window.ParchamCore !== 'function') {
                return;
            }
            const res = await window.ParchamCore('pw_sch_dtl', { batchId, subjectId, scheduleId });
            const item = res && res.data;
            const attachments = [];
            if (item) {
                [...(item.homeworkIds || []), ...(item.attachmentIds ? [{ attachmentIds: item.attachmentIds }] : [])].forEach(g => {
                    (g.attachmentIds || []).forEach(att => {
                        const link = (att.baseUrl || '') + (att.key || '');
                        if (link) {
                            attachments.push(link.startsWith('http') ? link : 'https://static.pw.live/' + link);
                        }
                    });
                });
            }
            if (attachments.length > 0 && window.AndroidPlayerBridge && window.AndroidPlayerBridge.downloadFile) {
                let name = getCleanLectureTitle().replace(/[/\\?%*:|"<>]/g, '_');
                if (!name.toLowerCase().endsWith('.pdf')) name += '.pdf';
                window.AndroidPlayerBridge.downloadFile(attachments[0], name);
            }
        } catch (_) {
        } finally {
            btn.innerHTML = oldHtml;
        }
    }

    // 4. Download direct video stream if MP4/WebM, otherwise download PDF notes
    function downloadVideoOrNotes(notesBtn) {
        try {
            const video = document.getElementById('video') || document.querySelector('video');
            const params = new URLSearchParams(window.location.search);
            const rawSrc = (video && (video.currentSrc || video.src)) || params.get('vUrl') || '';
            const lower = String(rawSrc).toLowerCase();
            if (rawSrc && !lower.startsWith('blob:') && !lower.includes('.m3u8') && !lower.includes('.mpd')) {
                let name = getCleanLectureTitle().replace(/[/\\?%*:|"<>]/g, '_');
                if (!name.toLowerCase().endsWith('.mp4') && !name.toLowerCase().endsWith('.webm')) {
                    name += '.mp4';
                }
                if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.downloadFile) {
                    window.AndroidPlayerBridge.downloadFile(rawSrc, name);
                    return;
                }
            }
        } catch (_) {}
        downloadLectureNotes(notesBtn);
    }

    // 5. Inject lightweight Notes & Video Download buttons + Rotate button into StudyParcham's native #top-bar
    function injectPlayerToolbarButtons() {
        const topIcons = document.querySelector('#top-bar .top-icons');
        if (!topIcons || document.getElementById('sp-dl-notes-btn')) return;

        const notesBtn = document.createElement('button');
        notesBtn.id = 'sp-dl-notes-btn';
        notesBtn.className = 'classic-top-btn';
        notesBtn.title = 'Download Notes PDF';
        notesBtn.innerHTML = '<i class="fas fa-file-pdf"></i>';
        notesBtn.onclick = (e) => {
            e.stopPropagation();
            downloadLectureNotes(notesBtn);
        };

        const dlBtn = document.createElement('button');
        dlBtn.id = 'sp-dl-video-btn';
        dlBtn.className = 'classic-top-btn';
        dlBtn.title = 'Download Lecture / Notes';
        dlBtn.innerHTML = '<i class="fas fa-download"></i>';
        dlBtn.onclick = (e) => {
            e.stopPropagation();
            downloadVideoOrNotes(notesBtn);
        };

        const rotBtn = document.createElement('button');
        rotBtn.id = 'sp-rotate-btn';
        rotBtn.className = 'classic-top-btn';
        rotBtn.title = 'Rotate Screen';
        rotBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        rotBtn.onclick = (e) => {
            e.stopPropagation();
            if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.toggleOrientation) {
                window.AndroidPlayerBridge.toggleOrientation();
            }
        };

        topIcons.prepend(rotBtn);
        topIcons.prepend(dlBtn);
        topIcons.prepend(notesBtn);
    }

    // 6. Lightweight Watch Progress + Play State Sync (no heavy polling loops)
    let boundVideo = null;
    let lastProgressSent = 0;

    function syncProgress(video, force) {
        if (!video || !window.AndroidPlayerBridge || !window.AndroidPlayerBridge.logWatchProgress) return;
        const now = Date.now();
        if (!force && now - lastProgressSent < 10000) return;
        const dur = Number(video.duration) || 0;
        const cur = Number(video.currentTime) || 0;
        if (dur <= 0 || cur <= 0) return;
        lastProgressSent = now;
        const pct = Math.min(100, Math.max(0, Math.round((cur / dur) * 100)));
        try {
            window.AndroidPlayerBridge.logWatchProgress(getCleanLectureTitle(), '', '', cur, dur, pct);
        } catch (_) {}
    }

    function attachVideoListeners() {
        injectPlayerToolbarButtons();
        const video = document.getElementById('video') || document.querySelector('video');
        if (!video || video === boundVideo) return;
        boundVideo = video;

        // Low-spec friendly playback attributes
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');

        const notifyPlayState = () => {
            try {
                if (window.AndroidPlayerBridge && window.AndroidPlayerBridge.onVideoPlayStateChanged) {
                    const playing = !video.paused && !video.ended;
                    window.AndroidPlayerBridge.onVideoPlayStateChanged(playing);
                }
            } catch (_) {}
        };

        video.addEventListener('play', notifyPlayState);
        video.addEventListener('playing', notifyPlayState);
        video.addEventListener('pause', () => {
            notifyPlayState();
            syncProgress(video, true);
        });
        video.addEventListener('ended', () => {
            notifyPlayState();
            syncProgress(video, true);
        });
        video.addEventListener('timeupdate', () => syncProgress(video, false));
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', attachVideoListeners, { once: true });
    } else {
        attachVideoListeners();
    }
    window.addEventListener('load', attachVideoListeners, { once: true });
    setTimeout(attachVideoListeners, 1000);
})();
