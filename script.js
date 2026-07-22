
    
        let timerInterval = null;
        let timerSeconds = 0;
        let isTimerRunning = false;
        let audioContext = null;

        function updateClock() {
            const now = new Date();
            const is24Hour = document.getElementById('format-toggle').checked;
            
            let hours = now.getHours();
            const minutes = now.getMinutes().toString().padStart(2, '0');
            const seconds = now.getSeconds().toString().padStart(2, '0');
            
            let timeString;
            if (is24Hour) {
                timeString = `${hours.toString().padStart(2, '0')}:${minutes}:${seconds}`;
            } else {
                const ampm = hours >= 12 ? 'PM' : 'AM';
                hours = hours % 12;
                hours = hours ? hours : 12; 
                timeString = `${hours}:${minutes}:${seconds} ${ampm}`;
            }
            
            document.getElementById('clock').textContent = timeString;
   
            const options = { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
            };
            document.getElementById('date').textContent = 
                now.toLocaleDateString('fr-FR', options);
        }

        function formatTimerDisplay(seconds) {
            const mins = Math.floor(seconds / 60);
            const secs = seconds % 60;
            return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }

        function updateTimerDisplay() {
            const display = document.getElementById('timer');
            display.textContent = formatTimerDisplay(timerSeconds);
            
            display.className = 'timer-display';
            if (timerSeconds === 0 && !isTimerRunning) {
                display.classList.add('timer-finished');
            } else if (isTimerRunning) {
                display.classList.add('timer-running');
            } else {
                display.classList.add('timer-paused');
            }
        }

        function startTimer() {
            if (!isTimerRunning) {
                if (timerSeconds === 0) {
                    const minutes = parseInt(document.getElementById('timer-minutes').value);
                    timerSeconds = minutes * 60;
                }
                
                isTimerRunning = true;
                timerInterval = setInterval(() => {
                    timerSeconds--;
                    updateTimerDisplay();
                    
                    if (timerSeconds <= 0) {
                        clearInterval(timerInterval);
                        isTimerRunning = false;
                        playAlertSound();
                        updateTimerDisplay();
                        
                        // Notification du navigateur si supportée
                        if ('Notification' in window && Notification.permission === 'granted') {
                            new Notification('Timer terminé !', {
                                body: 'Votre timer est arrivé à terme.',
                                icon: '⏰'
                            });
                        }
                    }
                }, 1000);
                
                updateTimerDisplay();
            }
        }

        function pauseTimer() {
            if (isTimerRunning) {
                clearInterval(timerInterval);
                isTimerRunning = false;
                updateTimerDisplay();
            }
        }

        function resetTimer() {
            clearInterval(timerInterval);
            isTimerRunning = false;
            timerSeconds = 0;
            updateTimerDisplay();
        }

        // === GESTION DU SON ===
        function initAudioContext() {
            if (!audioContext) {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
            }
            return audioContext;
        }

        function playAlertSound() {
            const soundType = document.getElementById('alert-sound').value;
            const ctx = initAudioContext();
            
            const oscillator = ctx.createOscillator();
            const gainNode = ctx.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(ctx.destination);
            
            // Configuration selon le type de son
            switch (soundType) {
                case 'beep':
                    oscillator.frequency.setValueAtTime(800, ctx.currentTime);
                    oscillator.frequency.setValueAtTime(600, ctx.currentTime + 0.1);
                    gainNode.gain.setValueAtTime(0.3, ctx.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
                    oscillator.start(ctx.currentTime);
                    oscillator.stop(ctx.currentTime + 0.3);
                    break;
                    
                case 'chime':
                    // Séquence de notes pour un carillon
                    [523, 659, 784, 1047].forEach((freq, index) => {
                        const osc = ctx.createOscillator();
                        const gain = ctx.createGain();
                        osc.connect(gain);
                        gain.connect(ctx.destination);
                        
                        osc.frequency.setValueAtTime(freq, ctx.currentTime);
                        gain.gain.setValueAtTime(0.2, ctx.currentTime + index * 0.2);
                        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + index * 0.2 + 0.5);
                        
                        osc.start(ctx.currentTime + index * 0.2);
                        osc.stop(ctx.currentTime + index * 0.2 + 0.5);
                    });
                    break;
                    
                case 'bell':
                    oscillator.frequency.setValueAtTime(1000, ctx.currentTime);
                    oscillator.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 1);
                    gainNode.gain.setValueAtTime(0.4, ctx.currentTime);
                    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5);
                    oscillator.start(ctx.currentTime);
                    oscillator.stop(ctx.currentTime + 1.5);
                    break;
            }
        }

        // === GESTION DES THÈMES ===
        function toggleTheme() {
            const isDark = document.getElementById('theme-toggle').checked;
            document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
        }

        function loadSettings() {
            // Charger le thème
            const savedTheme = localStorage.getItem('theme') || 'light';
            document.documentElement.setAttribute('data-theme', savedTheme);
            document.getElementById('theme-toggle').checked = savedTheme === 'dark';
            
            // Charger le format d'heure
            const savedFormat = localStorage.getItem('timeFormat') || '24h';
            document.getElementById('format-toggle').checked = savedFormat === '24h';
            
            // Charger le son d'alerte
            const savedSound = localStorage.getItem('alertSound') || 'beep';
            document.getElementById('alert-sound').value = savedSound;
        }

        function saveSettings() {
            const isDark = document.getElementById('theme-toggle').checked;
            const is24Hour = document.getElementById('format-toggle').checked;
            const alertSound = document.getElementById('alert-sound').value;
            
            localStorage.setItem('theme', isDark ? 'dark' : 'light');
            localStorage.setItem('timeFormat', is24Hour ? '24h' : '12h');
            localStorage.setItem('alertSound', alertSound);
        }

        // === INITIALISATION ===
        document.addEventListener('DOMContentLoaded', function() {
            // Charger les paramètres sauvegardés
            loadSettings();
            
            // Demander permission pour les notifications
            if ('Notification' in window && Notification.permission === 'default') {
                Notification.requestPermission();
            }
            
            // Démarrer l'horloge
            updateClock();
            setInterval(updateClock, 1000);
            
            // Initialiser l'affichage du timer
            updateTimerDisplay();
            
            // === EVENT LISTENERS ===
            
            // Boutons du timer
            document.getElementById('start-timer').addEventListener('click', startTimer);
            document.getElementById('pause-timer').addEventListener('click', pauseTimer);
            document.getElementById('reset-timer').addEventListener('click', resetTimer);
            
            // Paramètres
            document.getElementById('theme-toggle').addEventListener('change', function() {
                toggleTheme();
                saveSettings();
            });
            
            document.getElementById('format-toggle').addEventListener('change', function() {
                updateClock(); // Mise à jour immédiate de l'affichage
                saveSettings();
            });
            
            document.getElementById('alert-sound').addEventListener('change', saveSettings);
            
            // Test du son
            document.getElementById('test-sound').addEventListener('click', function() {
                // Initialiser le contexte audio si nécessaire (requis par certains navigateurs)
                if (!audioContext) {
                    initAudioContext();
                }
                playAlertSound();
            });
            
            // Mise à jour du timer quand on change la durée (si le timer n'est pas en cours)
            document.getElementById('timer-minutes').addEventListener('input', function() {
                if (!isTimerRunning && timerSeconds === 0) {
                    const minutes = parseInt(this.value) || 0;
                    timerSeconds = minutes * 60;
                    updateTimerDisplay();
                }
            });
            
            // Support des raccourcis clavier
            document.addEventListener('keydown', function(event) {
                // Empêcher les raccourcis si on tape dans un input
                if (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT') {
                    return;
                }
                
                switch (event.code) {
                    case 'Space':
                        event.preventDefault();
                        if (isTimerRunning) {
                            pauseTimer();
                        } else {
                            startTimer();
                        }
                        break;
                    case 'KeyR':
                        event.preventDefault();
                        resetTimer();
                        break;
                    case 'KeyT':
                        event.preventDefault();
                        document.getElementById('theme-toggle').click();
                        break;
                }
            });
        });

        // === FONCTIONS UTILITAIRES ===
        
        // Ajouter des animations aux cartes au chargement
        window.addEventListener('load', function() {
            const cards = document.querySelectorAll('.card');
            cards.forEach((card, index) => {
                setTimeout(() => {
                    card.style.animation = `fadeIn 0.5s ease-in-out ${index * 0.1}s both`;
                }, 100);
            });
        });
 