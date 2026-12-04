document.addEventListener('DOMContentLoaded', () => {
    const $ = (selector, scope = document) => scope.querySelector(selector);
    const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

    /* ---------------- 时钟 ---------------- */
    const clockEl = $('#dateTime');
    const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    const pad = (n) => String(n).padStart(2, '0');

    function updateClock() {
        const now = new Date();
        clockEl.textContent = [
            `${now.getFullYear()}年${pad(now.getMonth() + 1)}月${pad(now.getDate())}日`,
            WEEK[now.getDay()],
            `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`
        ].join(' · ');
    }

    updateClock();
    setInterval(updateClock, 1000);

    /* ---------------- 滚动渐入 / 渐出 ---------------- */
    const items = $$('.timeline-item');

    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                // 进入视口中部时渐入，离开时渐出
                entry.target.classList.toggle('is-visible', entry.isIntersecting);
            });
        }, { threshold: 0, rootMargin: '-12% 0px -12% 0px' });

        items.forEach((item) => observer.observe(item));
    } else {
        items.forEach((item) => item.classList.add('is-visible'));
    }

    /* ---------------- 阅读进度 & 时间轴填充 ---------------- */
    const timeline = $('.timeline');
    const readProgress = $('#readProgress');

    function updateScrollProgress() {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        readProgress.style.transform = `scaleX(${ratio})`;

        if (timeline) {
            const rect = timeline.getBoundingClientRect();
            const anchor = window.innerHeight * 0.55;
            const fill = Math.min(1, Math.max(0, (anchor - rect.top) / rect.height));
            timeline.style.setProperty('--fill', `${(fill * 100).toFixed(2)}%`);
        }
    }

    let ticking = false;
    window.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            updateScrollProgress();
            ticking = false;
        });
    }, { passive: true });

    window.addEventListener('resize', updateScrollProgress);
    window.addEventListener('load', updateScrollProgress);
    updateScrollProgress();

    /* ---------------- 大图预览 ---------------- */
    const photos = $$('.timeline-photo img').map((img, index) => ({
        src: img.dataset.full || img.src,
        alt: img.alt || `照片 ${index + 1}`
    }));

    const overlay = $('#imagePreview');
    const previewImage = $('#previewImage');
    const previewCaption = $('#previewCaption');
    const previewCounter = $('#previewCounter');
    let current = 0;
    let lastFocused = null;

    function renderPhoto(index) {
        if (!photos.length) return;
        current = (index + photos.length) % photos.length;
        const photo = photos[current];

        previewImage.classList.remove('is-loaded');
        previewImage.onload = () => previewImage.classList.add('is-loaded');
        previewImage.onerror = () => previewImage.classList.add('is-loaded');
        previewImage.src = photo.src;
        previewImage.alt = photo.alt;

        previewCaption.textContent = photo.alt;
        previewCounter.textContent = `${current + 1} / ${photos.length}`;
    }

    function openPreview(index) {
        lastFocused = document.activeElement;
        renderPhoto(index);
        overlay.classList.add('show');
        overlay.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
        document.addEventListener('keydown', handleKeydown);
        $('#previewClose').focus({ preventScroll: true });
    }

    function closePreview() {
        overlay.classList.remove('show');
        overlay.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('no-scroll');
        document.removeEventListener('keydown', handleKeydown);
        if (lastFocused && lastFocused.focus) lastFocused.focus({ preventScroll: true });
    }

    function handleKeydown(e) {
        if (e.key === 'Escape') closePreview();
        if (e.key === 'ArrowLeft') renderPhoto(current - 1);
        if (e.key === 'ArrowRight') renderPhoto(current + 1);
    }

    $$('.timeline-photo').forEach((figure, index) => {
        figure.addEventListener('click', () => openPreview(index));
        figure.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openPreview(index);
            }
        });
    });

    $('#previewClose').addEventListener('click', closePreview);
    $('#previewPrev').addEventListener('click', () => renderPhoto(current - 1));
    $('#previewNext').addEventListener('click', () => renderPhoto(current + 1));

    overlay.addEventListener('click', (e) => {
        if (e.target === overlay || e.target === overlay.querySelector('.preview-stage')) closePreview();
    });

    // 移动端左右滑动切换
    let touchStartX = 0;
    let touchStartY = 0;
    overlay.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
    }, { passive: true });

    overlay.addEventListener('touchend', (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
            renderPhoto(dx > 0 ? current - 1 : current + 1);
        } else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) {
            closePreview();
        }
    }, { passive: true });

    // 防止图片被拖拽
    previewImage.addEventListener('dragstart', (e) => e.preventDefault());

    /* ---------------- 音乐播放器 ---------------- */
    const audio = $('#bgMusic');
    const playBtn = $('#playPauseBtn');
    const disc = $('#disc');
    const progressBar = $('#progressBar');
    const progressFill = $('#progress');
    const musicHint = $('#musicHint');

    audio.loop = true;
    audio.volume = 0.5;

    function setPlayingState(isPlaying) {
        playBtn.classList.toggle('playing', isPlaying);
        playBtn.setAttribute('aria-label', isPlaying ? '暂停背景音乐' : '播放背景音乐');
        disc.classList.toggle('spin', isPlaying);
        musicHint.textContent = isPlaying ? '正在播放 · 温柔的记忆' : '点一下，让回忆有声音';
    }

    function playMusic() {
        const promise = audio.play();
        if (promise && typeof promise.then === 'function') {
            promise.then(() => setPlayingState(true)).catch(() => setPlayingState(false));
        }
    }

    playBtn.addEventListener('click', () => {
        if (audio.paused) {
            playMusic();
        } else {
            audio.pause();
        }
    });

    audio.addEventListener('play', () => setPlayingState(true));
    audio.addEventListener('pause', () => setPlayingState(false));

    audio.addEventListener('timeupdate', () => {
        if (!audio.duration) return;
        const percent = (audio.currentTime / audio.duration) * 100;
        progressFill.style.width = `${percent}%`;
        progressBar.setAttribute('aria-valuenow', Math.round(percent));
    });

    progressBar.addEventListener('click', (e) => {
        if (!audio.duration) return;
        const rect = progressBar.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
        audio.currentTime = ratio * audio.duration;
    });

    progressBar.addEventListener('keydown', (e) => {
        if (!audio.duration) return;
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = e.key === 'ArrowRight' ? 5 : -5;
        audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + step));
    });

    // 浏览器一般禁止自动播放，首次交互后再尝试
    function unlockMusic(e) {
        if (e && e.target && e.target.closest && e.target.closest('#playPauseBtn')) return;
        if (!audio.paused) return;
        const promise = audio.play();
        if (promise && typeof promise.then === 'function') {
            promise
                .then(() => {
                    ['pointerdown', 'keydown'].forEach((type) => document.removeEventListener(type, unlockMusic));
                })
                .catch(() => {});
        }
    }

    playMusic();
    ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, unlockMusic));

    // 切到后台时暂停，回来后继续
    let resumeOnShow = false;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            resumeOnShow = !audio.paused;
            if (resumeOnShow) audio.pause();
        } else if (resumeOnShow) {
            resumeOnShow = false;
            playMusic();
        }
    });
});
