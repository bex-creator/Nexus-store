'use strict';
    // --- QUICK LAUNCHER LOGIC ---
    window.isLauncherMenuOpen = false;
    window.toggleLauncherMenu = () => {
        window.isLauncherMenuOpen = !window.isLauncherMenuOpen;
        const menu = document.getElementById('quick-launcher-menu');
        const btn = document.getElementById('quick-launcher-btn');
        if (window.isLauncherMenuOpen) {
            menu.classList.remove('hidden');
            menu.classList.add('flex');
            if (btn) btn.classList.add('scale-110', 'bg-indigo-500');
        } else {
            menu.classList.add('hidden');
            menu.classList.remove('flex');
            if (btn) btn.classList.remove('scale-110', 'bg-indigo-500');
        }
    };

    // --- CONSOLE MODE LOGIC ---
    window.isConsoleMode = false;
    window.consoleSelectedIndex = 0;
    window.isConsoleGameRunning = false;
    window.isConsoleMenuOpen = false;
    window.consoleMenuIndex = 0;
    window.consoleLaunchUrl = null;
    window.consoleLaunchBlob = false;
    let gamepadLoopId;
    let lastButtonState = {};

    window.toggleConsoleMode = () => {
        const consoleEl = document.getElementById('console-mode');
        window.isConsoleMode = !window.isConsoleMode;
        
        window.closeModal('theme-modal');
        window.isLauncherMenuOpen = false;
        const launcherMenu = document.getElementById('quick-launcher-menu');
        if(launcherMenu) { launcherMenu.classList.add('hidden'); launcherMenu.classList.remove('flex'); }

        if (window.isConsoleMode) {
            // Request full screen for maximum immersion
            if (document.documentElement.requestFullscreen) {
                document.documentElement.requestFullscreen().catch(e => console.log("Fullscreen request was blocked."));
            }
            consoleEl.classList.remove('hidden');
            consoleEl.classList.add('flex');
            setTimeout(() => consoleEl.classList.remove('opacity-0'), 10);
            
            window.consoleSelectedIndex = 0;
            window.renderConsoleApps();
            gamepadLoopId = requestAnimationFrame(gamepadLoop);
            window.showToast('Console Mode Activated', 'Connect a Gamepad or use Arrow Keys!', 'ph-game-controller', 'indigo');
        } else {
            // Exit Console Mode
            if (window.isConsoleGameRunning) window.exitConsoleGame();
            if (document.exitFullscreen && document.fullscreenElement) {
                document.exitFullscreen().catch(e => {});
            }
            consoleEl.classList.add('opacity-0');
            setTimeout(() => {
                consoleEl.classList.add('hidden');
                consoleEl.classList.remove('flex');
            }, 500);
            cancelAnimationFrame(gamepadLoopId);
        }
    };

    window.toggleConsoleMenu = () => {
        window.isConsoleMenuOpen = !window.isConsoleMenuOpen;
        const menu = document.getElementById('console-pause-menu');
        
        if (window.isConsoleMenuOpen) {
            menu.classList.remove('hidden');
            menu.classList.add('flex');
            window.consoleMenuIndex = 0;
            window.updateConsoleMenuUI();
        } else {
            menu.classList.add('hidden');
            menu.classList.remove('flex');
        }
    };

    window.updateConsoleMenuUI = () => {
        const resumeBtn = document.getElementById('console-btn-resume');
        const exitBtn = document.getElementById('console-btn-exit');
        
        const activeClasses = ['border-indigo-500', 'bg-indigo-500/20', 'text-white', 'shadow-[0_0_30px_rgba(99,102,241,0.5)]'];
        const inactiveClasses = ['border-transparent', 'bg-slate-800', 'text-slate-400'];
        
        if (window.consoleMenuIndex === 0) {
            resumeBtn.classList.add(...activeClasses);
            resumeBtn.classList.remove(...inactiveClasses);
            exitBtn.classList.add(...inactiveClasses);
            exitBtn.classList.remove(...activeClasses);
        } else {
            exitBtn.classList.add(...activeClasses);
            exitBtn.classList.remove(...inactiveClasses);
            resumeBtn.classList.add(...inactiveClasses);
            resumeBtn.classList.remove(...activeClasses);
        }
    };

    window.exitConsoleGame = () => {
        window.isConsoleGameRunning = false;
        window.isConsoleMenuOpen = false;
        
        const player = document.getElementById('console-player');
        const iframe = document.getElementById('console-player-frame');
        const menu = document.getElementById('console-pause-menu');
        
        player.classList.add('hidden');
        menu.classList.add('hidden');
        menu.classList.remove('flex');
        iframe.src = 'about:blank';
        
        if (window.consoleLaunchUrl && window.consoleLaunchBlob) {
            URL.revokeObjectURL(window.consoleLaunchUrl);
        }
        window.consoleLaunchUrl = null;
        window.consoleLaunchBlob = false;
    };

    window.renderConsoleApps = () => {
        const carousel = document.getElementById('console-carousel');
        
        // Grab real apps from the database
        const displayApps = (window.apps && window.apps.length > 0) ? window.apps : [];

        carousel.innerHTML = displayApps.map((app, index) => {
            let bgHtml = '';
            if (app.banner) {
                bgHtml = `<img src="${app.banner}" class="w-full h-[65%] object-cover absolute top-0 left-0 z-0" />`;
            } else if (app.icon) {
                // If they have an icon but no banner, use the icon for the background!
                bgHtml = `<img loading="lazy" decoding="async" src="${app.icon}" class="w-full h-[65%] object-cover absolute top-0 left-0 z-0 opacity-80" />`;
            } else {
                // Fallback to beautiful CSS gradients with Phosphor icons
                bgHtml = `<div class="w-full h-[65%] absolute top-0 left-0 z-0 ${app.bgClass || 'bg-slate-800'} flex items-center justify-center"><i class="${app.iconClass || 'ph-app-window'} text-[8rem] text-white opacity-40"></i></div>`;
            }
            
            return `
            <div id="console-app-${index}" class="console-item flex-shrink-0 w-[450px] h-[600px] mx-6 rounded-[2rem] bg-slate-900 border-[6px] border-transparent opacity-50 scale-90 transition-all duration-300 flex flex-col overflow-hidden snap-center cursor-pointer shadow-2xl relative" onclick="if(window.consoleSelectedIndex===${index}) { window.consoleLaunchApp('${app.id}'); } else { window.consoleSelectedIndex=${index}; window.updateConsoleSelection(); }">
                ${bgHtml}
                <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/90 to-transparent z-10"></div>
                <div class="relative z-20 p-8 flex-1 flex flex-col justify-end">
                    <h3 class="text-4xl font-black mb-3 text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.8)]">${sanitizeHTML(app.title) || 'Unknown App'}</h3>
                    <p class="text-lg text-slate-300 line-clamp-2 drop-shadow-md">${sanitizeHTML(app.description) || 'No description provided.'}</p>
                    <div class="mt-6 flex items-center gap-3">
                       <div class="bg-indigo-600 text-white px-6 py-3 rounded-full font-bold text-sm tracking-widest shadow-lg shadow-indigo-500/30 group-hover:bg-indigo-500 transition-colors">PRESS START</div>
                    </div>
                </div>
            </div>
            `;
        }).join('');
        
        setTimeout(window.updateConsoleSelection, 50);
    };

    window.updateConsoleSelection = () => {
        const items = document.querySelectorAll('.console-item');
        items.forEach((el, i) => {
            if(i === window.consoleSelectedIndex) {
                el.classList.remove('border-transparent', 'opacity-50', 'scale-90');
                el.classList.add('border-indigo-400', 'scale-105', 'opacity-100', 'shadow-[0_0_80px_rgba(99,102,241,0.5)]', 'z-50');
                el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
            } else {
                el.classList.add('border-transparent', 'opacity-50', 'scale-90');
                el.classList.remove('border-indigo-400', 'scale-105', 'opacity-100', 'shadow-[0_0_80px_rgba(99,102,241,0.5)]', 'z-50');
            }
        });
    };

    window.consoleLaunchApp = (appId) => {
        const app = window.apps.find(a => a.id === appId);
        if (!app) return;
        
        // Ownership Check
        let hasAccess = false;
        let appPrice = Number(app.price) || 0;
        
        if (appPrice === 0 || window.isAuthorizedAdmin) {
            hasAccess = true;
        } else if (currentUser) {
            const me = systemUsers.find(u => u.uid === currentUser.uid);
            const purchasedApps = me?.purchasedApps || [];
            if (me && me.isNexusPlus) hasAccess = true;
            else if (purchasedApps.includes(app.id) || app.authorId === currentUser.uid) hasAccess = true;
        }
        
        // Launch or prompt purchase
        if (hasAccess) {
            const activeVersionObj = nexusGetActivePublicAppVersion(app, appId);
            if (!activeVersionObj) {
                showModal('Web Build Unavailable', 'This app does not have a saved public release to launch.');
                return;
            }

            let launchUrl = '';
            if (activeVersionObj.payloadType === 'url' && activeVersionObj.appUrl) {
                launchUrl = activeVersionObj.appUrl.startsWith('http') ? activeVersionObj.appUrl : 'https://' + activeVersionObj.appUrl;
            } else if (activeVersionObj.payloadType === 'code' && activeVersionObj.code) {
                const blob = new Blob([activeVersionObj.code], { type: 'text/html' });
                launchUrl = URL.createObjectURL(blob);
                window.consoleLaunchBlob = true;
            }

            window.consoleLaunchUrl = launchUrl;
            
            const player = document.getElementById('console-player');
            const iframe = document.getElementById('console-player-frame');
            
            iframe.src = launchUrl;
            player.classList.remove('hidden');
            
            window.isConsoleGameRunning = true;
            window.isConsoleMenuOpen = false;
            
            window.showToast('Game Started', 'Press "M" to open the Nexus Menu', 'ph-game-controller', 'indigo');
            
            // Re-use standard live presence tracker
            if (currentUser) {
               const me = systemUsers.find(u => u.uid === currentUser.uid);
               let recent = me?.recentApps || [];
               recent = [app.id, ...recent.filter(id => id !== app.id)].slice(0, 10);
               updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), {
                   currentActivity: { appId: app.id, title: app.title, timestamp: Date.now() },
                   recentApps: recent
               });
            }

        } else {
            window.showToast('Premium App', 'Opening store page to purchase...', 'ph-lock-key', 'amber');
            window.toggleConsoleMode();
            window.navigate('details', app.id);
        }
    };

    // Console Mode Keyboard Navigation
    document.addEventListener('keydown', (e) => {
        if (!window.isConsoleMode) return;
        
        // Intercept while playing a game
        if (window.isConsoleGameRunning) {
            if (e.key === 'm' || e.key === 'M' || e.key === 'Backspace') {
                e.preventDefault();
                window.toggleConsoleMenu();
            } else if (e.key === 'Escape') {
                // Browser forces exit full screen, but we can at least open the menu to pause the game
                window.toggleConsoleMenu();
            } else if (window.isConsoleMenuOpen) {
                if (e.key === 'ArrowUp' || e.key === 'w') {
                    e.preventDefault();
                    window.consoleMenuIndex = 0;
                    window.updateConsoleMenuUI();
                } else if (e.key === 'ArrowDown' || e.key === 's') {
                    e.preventDefault();
                    window.consoleMenuIndex = 1;
                    window.updateConsoleMenuUI();
                } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (window.consoleMenuIndex === 0) window.toggleConsoleMenu();
                    else window.exitConsoleGame();
                }
            }
            return; // Stop standard library navigation while in game
        }

        // Library Navigation
        const appsCount = document.querySelectorAll('.console-item').length;
        if (appsCount === 0) return;

        if (e.key === 'ArrowRight' || e.key === 'd') {
            e.preventDefault();
            window.consoleSelectedIndex = Math.min(window.consoleSelectedIndex + 1, appsCount - 1);
            window.updateConsoleSelection();
        } else if (e.key === 'ArrowLeft' || e.key === 'a') {
            e.preventDefault();
            window.consoleSelectedIndex = Math.max(window.consoleSelectedIndex - 1, 0);
            window.updateConsoleSelection();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const displayApps = (window.apps && window.apps.length > 0) ? window.apps : null;
            if(displayApps && displayApps[window.consoleSelectedIndex]) {
                window.consoleLaunchApp(displayApps[window.consoleSelectedIndex].id);
            } else {
                window.showToast('Test App Selected', 'Load real apps to play!', 'ph-info', 'indigo');
            }
        } else if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'm' || e.key === 'M') {
            window.toggleConsoleMode();
        }
    });

    // Console Mode Gamepad Polling (Xbox / PlayStation Controllers)
    function gamepadLoop() {
        if (!window.isConsoleMode) return;
        const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
        const pad = gamepads[0];
        
        if (pad) {
            const axesThreshold = 0.5;
            // Support D-Pad or Left Joystick
            const rightPressed = pad.buttons[15]?.pressed || pad.axes[0] > axesThreshold;
            const leftPressed = pad.buttons[14]?.pressed || pad.axes[0] < -axesThreshold;
            const upPressed = pad.buttons[12]?.pressed || pad.axes[1] < -axesThreshold;
            const downPressed = pad.buttons[13]?.pressed || pad.axes[1] > axesThreshold;
            
            const aPressed = pad.buttons[0]?.pressed; // 'A' button on Xbox, 'Cross' on PS
            const bPressed = pad.buttons[1]?.pressed; // 'B' button on Xbox, 'Circle' on PS
            const startPressed = pad.buttons[9]?.pressed; // Menu/Start button
            const selectPressed = pad.buttons[8]?.pressed; // View/Select button
            
            const menuTogglePressed = startPressed || selectPressed;

            if (window.isConsoleGameRunning) {
                // In-Game Menu Controls
                if (menuTogglePressed && !lastButtonState.menuToggle) {
                    window.toggleConsoleMenu();
                }

                if (window.isConsoleMenuOpen) {
                    if (upPressed && !lastButtonState.up) {
                        window.consoleMenuIndex = 0;
                        window.updateConsoleMenuUI();
                    } else if (downPressed && !lastButtonState.down) {
                        window.consoleMenuIndex = 1;
                        window.updateConsoleMenuUI();
                    }

                    if (aPressed && !lastButtonState.a) {
                        if (window.consoleMenuIndex === 0) window.toggleConsoleMenu();
                        else window.exitConsoleGame();
                    }

                    if (bPressed && !lastButtonState.b) {
                        window.toggleConsoleMenu(); // "B" backs out of the pause menu (resumes)
                    }
                }
            } else {
                // Library Cover Flow Controls
                const appsCount = document.querySelectorAll('.console-item').length;

                if (rightPressed && !lastButtonState.right) {
                    window.consoleSelectedIndex = Math.min(window.consoleSelectedIndex + 1, appsCount - 1);
                    window.updateConsoleSelection();
                } else if (leftPressed && !lastButtonState.left) {
                    window.consoleSelectedIndex = Math.max(window.consoleSelectedIndex - 1, 0);
                    window.updateConsoleSelection();
                }

                if (aPressed && !lastButtonState.a) {
                    const displayApps = (window.apps && window.apps.length > 0) ? window.apps : null;
                    if(displayApps && displayApps[window.consoleSelectedIndex]) {
                        window.consoleLaunchApp(displayApps[window.consoleSelectedIndex].id);
                    }
                }
                
                if (bPressed && !lastButtonState.b) {
                    window.toggleConsoleMode();
                }
            }

            // Save state to prevent multi-firing
            lastButtonState = { 
                right: rightPressed, left: leftPressed, 
                up: upPressed, down: downPressed,
                a: aPressed, b: bPressed, 
                menuToggle: menuTogglePressed 
            };
        }
        
        gamepadLoopId = requestAnimationFrame(gamepadLoop);
    }
