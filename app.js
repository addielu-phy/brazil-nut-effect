/**
 * ==========================================================================
 * 巴西堅果效應「探究與實作」- 網頁主控制邏輯 (app.js)
 * 實作：UI 綁定、理論頁籤切換、SVG 圖表渲染、測驗機制與證書生成、學習單匯出
 * ==========================================================================
 */

document.addEventListener("DOMContentLoaded", () => {
    // 1. 初始化物理模擬器
    const sim = new PhysicsSimulator("physics-canvas");
    sim.init();

    // ==========================================================================
    // 2. 模擬器控制元件與事件綁定
    // ==========================================================================
    const btnPlay = document.getElementById("btn-play");
    const btnPause = document.getElementById("btn-pause");
    const btnReset = document.getElementById("btn-reset");
    const simulationIndicator = document.getElementById("simulation-indicator");
    const simulationStatus = document.getElementById("simulation-status");
    
    // 滑桿元件
    const sliderFreq = document.getElementById("input-freq");
    const sliderAmp = document.getElementById("input-amp");
    const sliderDensity = document.getElementById("input-density");
    const sliderRadius = document.getElementById("input-radius");
    const sliderGrainR = document.getElementById("input-grain-r");
    
    // 滑桿數值顯示器
    const valFreq = document.getElementById("val-freq");
    const valAmp = document.getElementById("val-amp");
    const valDensity = document.getElementById("val-density");
    const valRadius = document.getElementById("val-radius");
    const valGrainR = document.getElementById("val-grain-r");
    
    // 核取方塊
    const chkConvection = document.getElementById("toggle-convection");
    const chkBounce = document.getElementById("toggle-bounce");
    
    // 預設按鈕
    const btnPresetBne = document.getElementById("preset-bne");
    const btnPresetRbne = document.getElementById("preset-rbne");
    const btnPresetHighVib = document.getElementById("preset-high-vib");
    
    // 遙測數據
    const telemHeight = document.getElementById("telemetry-height");
    const telemTime = document.getElementById("telemetry-time");
    
    // SVG 圖表元件
    const chartPath = document.getElementById("chart-path");
    const chartDot = document.getElementById("chart-dot");
    const shakerBox = document.getElementById("shaker-effect-box");

    // 模擬器狀態變更監聽器
    sim.onSimulationStateChange = (state) => {
        if (state === "running") {
            btnPlay.disabled = true;
            btnPause.disabled = false;
            simulationIndicator.className = "status-indicator running";
            shakerBox.className = "shaker-container shaking";
        } else if (state === "paused") {
            btnPlay.disabled = false;
            btnPause.disabled = true;
            simulationIndicator.className = "status-indicator paused";
            shakerBox.className = "shaker-container";
        } else if (state === "ready") {
            btnPlay.disabled = false;
            btnPause.disabled = true;
            simulationIndicator.className = "status-indicator";
            shakerBox.className = "shaker-container";
            // 重設 SVG 曲線
            chartPath.setAttribute("d", "");
            chartDot.style.display = "none";
        }
    };

    // 遙測數據即時更新監聽器
    sim.onTelemetryUpdate = (data) => {
        telemHeight.innerText = `${data.heightPercent}%`;
        telemTime.innerText = `${data.time}s`;
        simulationStatus.innerText = data.status;
        
        // 渲染 SVG 圖表
        if (data.history.length > 1) {
            const startX = 40;
            const endX = 390;
            const widthX = endX - startX;
            const startY = 110; // 0% height
            const endY = 10;   // 100% height
            const heightY = startY - endY;
            
            const pointsCount = data.history.length;
            let pathD = "";
            
            data.history.forEach((pt, idx) => {
                // X 軸：根據點的位置平分
                const px = startX + (idx / (pointsCount - 1)) * widthX;
                // Y 軸：高度比例對應
                const py = startY - pt.percent * heightY;
                
                if (idx === 0) pathD += `M ${px} ${py}`;
                else pathD += ` L ${px} ${py}`;
                
                // 最後一點更新即時小點
                if (idx === pointsCount - 1) {
                    chartDot.setAttribute("cx", px);
                    chartDot.setAttribute("cy", py);
                    chartDot.style.display = "block";
                }
            });
            
            chartPath.setAttribute("d", pathD);
        }
    };

    // 點擊事件綁定
    btnPlay.addEventListener("click", () => sim.play());
    btnPause.addEventListener("click", () => sim.pause());
    btnReset.addEventListener("click", () => sim.reset());

    // 變因滑桿變動事件
    function updateParams() {
        sim.applyParameters({
            frequency: sliderFreq.value,
            amplitude: sliderAmp.value,
            intruderDensity: sliderDensity.value,
            intruderRadius: sliderRadius.value,
            grainRadius: sliderGrainR.value,
            convectionEnabled: chkConvection.checked,
            bounceEnabled: chkBounce.checked
        });
        
        // 更新 UI 數值顯示
        valFreq.innerText = `${Number(sliderFreq.value).toFixed(1)} Hz`;
        valAmp.innerText = `${sliderAmp.value} px`;
        valDensity.innerText = `${Number(sliderDensity.value).toFixed(1)}x`;
        valRadius.innerText = `${sliderRadius.value} px`;
        valGrainR.innerText = `${sliderGrainR.value} px`;
    }

    [sliderFreq, sliderAmp, sliderDensity, sliderRadius, sliderGrainR].forEach(slider => {
        slider.addEventListener("input", updateParams);
    });

    [chkConvection, chkBounce].forEach(chk => {
        chk.addEventListener("change", updateParams);
    });

    // 預設檔載入
    function setPresetActive(activeBtn) {
        [btnPresetBne, btnPresetRbne, btnPresetHighVib].forEach(btn => btn.classList.remove("active"));
        activeBtn.classList.add("active");
    }

    btnPresetBne.addEventListener("click", () => {
        setPresetActive(btnPresetBne);
        sliderFreq.value = 8.0;
        sliderAmp.value = 12;
        sliderDensity.value = 1.0; // 輕密度
        sliderRadius.value = 32;
        sliderGrainR.value = 8;
        chkConvection.checked = true;
        chkBounce.checked = true;
        updateParams();
        sim.reset();
        simulationStatus.innerText = "經典巴西堅果效應已載入。大顆粒預計向上浮升！";
    });

    btnPresetRbne.addEventListener("click", () => {
        setPresetActive(btnPresetRbne);
        sliderFreq.value = 11.5;
        sliderAmp.value = 15;
        sliderDensity.value = 3.6; // 沉重密度比
        sliderRadius.value = 32;
        sliderGrainR.value = 8;
        chkConvection.checked = true;
        chkBounce.checked = true;
        updateParams();
        sim.reset();
        simulationStatus.innerText = "反巴西堅果效應已載入。重力將使高密度顆粒沉入底部！";
    });

    btnPresetHighVib.addEventListener("click", () => {
        setPresetActive(btnPresetHighVib);
        sliderFreq.value = 22.0; // 極高頻率
        sliderAmp.value = 20;
        sliderDensity.value = 1.5;
        sliderRadius.value = 28;
        sliderGrainR.value = 9;
        chkConvection.checked = true;
        chkBounce.checked = true;
        updateParams();
        sim.reset();
        simulationStatus.innerText = "劇烈抖動已載入。觀察高度膨脹下的流態化現象！";
    });

    // ==========================================================================
    // 3. 物理理論面板切換 (Tabs)
    // ==========================================================================
    const tabButtons = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll(".tab-content");

    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            // 切換 Active 按鈕
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            // 切換對應的 Active 內容
            const targetTab = btn.getAttribute("data-tab");
            tabContents.forEach(content => {
                content.classList.remove("active");
                if (content.id === `tab-${targetTab}`) {
                    content.classList.add("active");
                }
            });
        });
    });

    // ==========================================================================
    // 4. 探究與實作課程學習單互動與匯出
    // ==========================================================================
    // 步驟卡片點擊聚焦
    const stepCards = document.querySelectorAll(".step-card");
    stepCards.forEach(card => {
        card.addEventListener("click", () => {
            stepCards.forEach(c => c.classList.remove("active"));
            card.classList.add("active");
            
            // 滑動到學習單對應區塊 (優化體驗)
            const targetTextarea = document.querySelector("#worksheet-form textarea");
            if (targetTextarea) {
                targetTextarea.focus();
            }
        });
    });

    // 「帶入當前模擬數據」按鈕
    const btnFillTelem = document.getElementById("btn-fill-telemetry");
    btnFillTelem.addEventListener("click", () => {
        const hVal = telemHeight.innerText;
        const tVal = telemTime.innerText;
        const freqVal = sliderFreq.value;
        const densVal = sliderDensity.value;
        const stateStr = simulationStatus.innerText;

        // 自動帶入表格第一列
        const tdDens1 = document.getElementById("td-dens-1");
        const tdVib1 = document.getElementById("td-vib-1");
        const tdState1 = document.getElementById("td-state-1");
        const tdTime1 = document.getElementById("td-time-1");

        // 若使用者已經有預設，則帶入第二列
        if (tdState1.value !== "") {
            const tdDens2 = document.getElementById("td-dens-2");
            const tdVib2 = document.getElementById("td-vib-2");
            const tdState2 = document.getElementById("td-state-2");
            const tdTime2 = document.getElementById("td-time-2");

            tdDens2.value = `${densVal}x`;
            tdVib2.value = `${freqVal}Hz / ${sliderAmp.value}px`;
            tdState2.value = stateStr.includes("頂層") || stateStr.includes("BNE") ? "大顆粒浮在頂部 (BNE)" : "大顆粒沉在底部 (RBNE)";
            tdTime2.value = `約 ${tVal}`;
            showToast("成功將最新實驗數據填入「實驗 B」！");
        } else {
            tdDens1.value = `${densVal}x`;
            tdVib1.value = `${freqVal}Hz / ${sliderAmp.value}px`;
            tdState1.value = stateStr.includes("頂層") || stateStr.includes("BNE") ? "大顆粒浮在頂部 (BNE)" : "大顆粒沉在底部 (RBNE)";
            tdTime1.value = `約 ${tVal}`;
            showToast("成功將當前實驗數據填入「實驗 A」！");
        }
    });

    // 匯出探究報告文字
    const btnExportTxt = document.getElementById("btn-export-txt");
    const btnCopyReport = document.getElementById("btn-copy-report");

    function generateReportString() {
        const school = document.getElementById("ws-school").value || "未填寫學校";
        const name = document.getElementById("ws-name").value || "匿名學習者";
        const hypothesis = document.getElementById("ws-hypothesis").value || "尚未填寫假說";
        const argument = document.getElementById("ws-argument").value || "尚未填寫論證";
        const application = document.getElementById("ws-application").value || "尚未填寫思考應用";

        // 表格數據
        const dens1 = document.getElementById("td-dens-1").value;
        const vib1 = document.getElementById("td-vib-1").value;
        const state1 = document.getElementById("td-state-1").value || "未記錄";
        const time1 = document.getElementById("td-time-1").value || "未記錄";

        const dens2 = document.getElementById("td-dens-2").value;
        const vib2 = document.getElementById("td-vib-2").value;
        const state2 = document.getElementById("td-state-2").value || "未記錄";
        const time2 = document.getElementById("td-time-2").value || "未記錄";

        return `=======================================================
   巴西堅果效應「探究與實作」課程實驗報告
=======================================================
學校名稱：${school}
組員姓名：${name}
研究日期：${new Date().toLocaleDateString("zh-TW")}

-------------------------------------------------------
一、 發現問題與初步假說
-------------------------------------------------------
${hypothesis}

-------------------------------------------------------
二、 物理模擬實驗數據記錄
-------------------------------------------------------
【實驗 A 組】
  * 大顆粒密度比：${dens1}
  * 震動頻率/振幅：${vib1}
  * 終點狀態：${state1}
  * 過程耗時：${time1}

【實驗 B 組】
  * 大顆粒密度比：${dens2}
  * 震動頻率/振幅：${vib2}
  * 終點狀態：${state2}
  * 過程耗時：${time2}

-------------------------------------------------------
三、 論證與理論建模
-------------------------------------------------------
${argument}

-------------------------------------------------------
四、 生活應用與改善方案思考
-------------------------------------------------------
${application}

=======================================================
報告結束 - 堅果力學虛擬實驗室 (Antigravity Physics Lab)`;
    }

    btnExportTxt.addEventListener("click", () => {
        const content = generateReportString();
        const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `巴西堅果效應探究報告_${document.getElementById("ws-name").value || "學習者"}.txt`;
        link.click();
        showToast("報告已成功匯出並下載！");
    });

    btnCopyReport.addEventListener("click", () => {
        const content = generateReportString();
        navigator.clipboard.writeText(content).then(() => {
            showToast("報告內容已成功複製到剪貼簿！");
        }).catch(err => {
            alert("複製失敗，請手動複製。");
        });
    });

    // ==========================================================================
    // 5. 渲染學術文獻與科展導讀
    // ==========================================================================
    const paperContainer = document.getElementById("academic-papers-container");
    if (paperContainer && typeof LITERATURE_DATA !== "undefined") {
        paperContainer.innerHTML = ""; // 移除 Loading 佔位
        LITERATURE_DATA.forEach(paper => {
            const card = document.createElement("article");
            card.className = "paper-card";
            card.innerHTML = `
                <span class="paper-year">${paper.year} 年</span>
                <h3 class="paper-title">${paper.title}</h3>
                <p class="paper-author">${paper.author}</p>
                <p class="paper-summary">${paper.summary}</p>
                <div class="paper-highlight">${paper.highlight}</div>
            `;
            paperContainer.appendChild(card);
        });
    }

    // ==========================================================================
    // 6. 互動知識問答測驗系統 (Quiz)
    // ==========================================================================
    let currentQuizIndex = 0;
    let quizScore = 0;

    const quizProgress = document.getElementById("quiz-progress");
    const quizQuestionBox = document.getElementById("quiz-question-box");
    const quizFeedbackBox = document.getElementById("quiz-feedback-box");
    const quizResultBox = document.getElementById("quiz-result-box");
    const btnNextQuestion = document.getElementById("btn-next-question");
    const btnRestartQuiz = document.getElementById("btn-restart-quiz");
    
    const fbTitle = document.getElementById("fb-title");
    const fbDesc = document.getElementById("fb-desc");
    const fbIcon = document.getElementById("fb-icon");

    function loadQuizQuestion() {
        if (typeof QUIZ_DATA === "undefined" || QUIZ_DATA.length === 0) return;
        
        quizFeedbackBox.style.display = "none";
        quizResultBox.style.display = "none";
        quizQuestionBox.style.display = "block";
        
        const q = QUIZ_DATA[currentQuizIndex];
        
        // 更新進度條
        const progressPercent = ((currentQuizIndex) / QUIZ_DATA.length) * 100;
        quizProgress.style.width = `${progressPercent || 5}%`;
        
        quizQuestionBox.innerHTML = `
            <div class="quiz-question-card">
                <span class="quiz-q-num">物理思維挑戰 第 ${currentQuizIndex + 1} / ${QUIZ_DATA.length} 題</span>
                <h3 class="quiz-question">${q.question}</h3>
                <div class="quiz-options-list">
                    ${q.options.map((opt, idx) => `
                        <button class="option-btn" data-option="${idx}">${opt}</button>
                    `).join("")}
                </div>
            </div>
        `;
        
        // 綁定選項點擊
        const optionBtns = quizQuestionBox.querySelectorAll(".option-btn");
        optionBtns.forEach(btn => {
            btn.addEventListener("click", () => {
                // 停用所有選項避免重複作答
                optionBtns.forEach(b => b.disabled = true);
                
                const selectedIdx = parseInt(btn.getAttribute("data-option"));
                checkQuizAnswer(selectedIdx, btn);
            });
        });
    }

    function checkQuizAnswer(selected, buttonElement) {
        const q = QUIZ_DATA[currentQuizIndex];
        const isCorrect = selected === q.correct;
        
        if (isCorrect) {
            quizScore++;
            buttonElement.style.borderColor = "var(--accent-green)";
            buttonElement.style.background = "rgba(0, 245, 160, 0.08)";
            
            quizFeedbackBox.className = "quiz-feedback correct";
            fbTitle.innerText = "🎉 答對了！非常優秀的物理概念！";
            fbIcon.innerHTML = `<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 4L12 14.01l-3-3" stroke-linecap="round" stroke-linejoin="round"/>`;
        } else {
            buttonElement.style.borderColor = "#ff6b6b";
            buttonElement.style.background = "rgba(255, 107, 107, 0.08)";
            
            quizFeedbackBox.className = "quiz-feedback incorrect";
            fbTitle.innerText = "❌ 答錯了，再思考看看！";
            fbIcon.innerHTML = `<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>`;
        }
        
        fbDesc.innerText = q.explanation;
        quizFeedbackBox.style.display = "block";
        
        // 更新下一題按鈕文字
        if (currentQuizIndex === QUIZ_DATA.length - 1) {
            btnNextQuestion.innerText = "查看探究證書";
        } else {
            btnNextQuestion.innerText = "下一題";
        }
    }

    btnNextQuestion.addEventListener("click", () => {
        if (currentQuizIndex < QUIZ_DATA.length - 1) {
            currentQuizIndex++;
            loadQuizQuestion();
        } else {
            // 完成所有題目，發行證書
            showCertificate();
        }
    });

    function showCertificate() {
        quizQuestionBox.style.display = "none";
        quizFeedbackBox.style.display = "none";
        quizProgress.style.width = "100%";
        
        // 從學習單表格取得名字
        const userName = document.getElementById("ws-name").value || "探究學者";
        document.getElementById("cert-user-name").innerText = userName;
        
        // 更新發證日期
        const certDate = document.querySelector(".cert-date");
        if (certDate) {
            const now = new Date();
            certDate.innerText = `發證日期：${now.getFullYear()}年${now.getMonth()+1}月${now.getDate()}日`;
        }

        quizResultBox.style.display = "block";
    }

    btnRestartQuiz.addEventListener("click", () => {
        currentQuizIndex = 0;
        quizScore = 0;
        loadQuizQuestion();
    });

    // 啟動作答
    loadQuizQuestion();

    // ==========================================================================
    // 7. Toast 微型懸浮通知元件
    // ==========================================================================
    function showToast(message) {
        const toast = document.createElement("div");
        toast.className = "toast-message";
        toast.innerText = message;
        
        // 樣式設定 (可直接以 JS 注入以精簡 CSS)
        Object.assign(toast.style, {
            position: "fixed",
            bottom: "40px",
            left: "50%",
            transform: "translateX(-50%) translateY(20px)",
            background: "rgba(15, 23, 42, 0.9)",
            border: "1px solid var(--accent-blue)",
            color: "var(--text-primary)",
            padding: "12px 24px",
            borderRadius: "50px",
            fontSize: "0.9rem",
            fontWeight: "600",
            boxShadow: "0 10px 30px rgba(0, 242, 254, 0.25)",
            zIndex: "9999",
            opacity: "0",
            transition: "all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)"
        });
        
        document.body.appendChild(toast);
        
        // 動態淡入
        setTimeout(() => {
            toast.style.opacity = "1";
            toast.style.transform = "translateX(-50%) translateY(0)";
        }, 50);
        
        // 動態淡出並移除
        setTimeout(() => {
            toast.style.opacity = "0";
            toast.style.transform = "translateX(-50%) translateY(-20px)";
            setTimeout(() => {
                toast.remove();
            }, 400);
        }, 3000);
    }
});
