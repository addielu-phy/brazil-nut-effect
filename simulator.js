/**
 * ==========================================================================
 * 巴西堅果效應「探究與實作」- 物理模擬引擎 (simulator.js)
 * 實作：2D 顆粒力學物理引擎 (重力、彈性碰撞、震動慣性、牆摩擦力對流、BNE/RBNE 分選)
 * ==========================================================================
 */

class GrainParticle {
    constructor(x, y, r, density, isIntruder = false) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.r = r;
        this.density = density;
        this.isIntruder = isIntruder;
        
        // 質量正比於面積 * 密度 (2D 簡化模型)
        this.mass = Math.PI * r * r * density;
        
        // 根據密度與類型設定顏色
        this.updateColor();
    }

    updateColor() {
        if (this.isIntruder) {
            // 大顆粒：根據密度變化顏色 (BNE輕: 紅色, RBNE重: 藍紫色)
            if (this.density >= 2.5) {
                this.color = "#8c7ae6"; // 沉重的深紫靛色
                this.glowColor = "rgba(140, 122, 230, 0.6)";
            } else if (this.density <= 0.6) {
                this.color = "#00f5a0"; // 極輕的薄荷綠色
                this.glowColor = "rgba(0, 245, 160, 0.6)";
            } else {
                this.color = "#ff6b6b"; // 經典巴西堅果紅
                this.glowColor = "rgba(255, 107, 107, 0.6)";
            }
        } else {
            // 背景小顆粒：帶有細微隨機亮度的溫暖麥色/花生黃
            const baseHue = 42; // 黃褐色
            const lightness = 50 + Math.floor(Math.random() * 15);
            this.color = `hsl(${baseHue}, 80%, ${lightness}%)`;
            this.glowColor = "transparent";
        }
    }
}

class PhysicsSimulator {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext("2d");
        this.width = this.canvas.width;
        this.height = this.canvas.height;
        
        // 實驗邊界 (稍微內縮，預留牆壁繪製空間)
        this.padding = 20;
        this.boxLeft = this.padding;
        this.boxRight = this.width - this.padding;
        this.boxBottom = this.height - 40;
        this.boxTop = this.padding + 20;
        
        // 物理常數
        this.gravity = 0.25;
        this.restitution = 0.32; // 顆粒間碰撞回復係數 (高衰減以模擬顆粒非彈性碰撞)
        this.boundaryRestitution = 0.25; // 牆面回復係數
        
        // 預設參數 (可由 UI 控制)
        this.frequency = 8.0;      // 震動頻率 (Hz)
        this.amplitude = 12.0;     // 震動振幅 (px)
        this.intruderDensity = 1.0; // 大顆粒密度比
        this.intruderRadius = 32.0; // 大顆粒半徑 (px)
        this.grainRadius = 8.0;    // 小顆粒平均半徑 (px)
        this.convectionEnabled = true; // 啟用邊界對流
        this.bounceEnabled = true;     // 啟用碰撞
        
        // 模擬狀態
        this.particles = [];
        this.intruder = null;
        this.isPlay = false;
        this.timeElapsed = 0;
        this.animationId = null;
        
        // 數據監控歷史記錄
        this.heightHistory = []; // 儲存 {time: sec, heightPercent: 0~1}
        this.maxHistoryPoints = 250;
        this.startTimeStamp = 0;
        
        // 回呼函數 (供 UI 更新遙測數據)
        this.onTelemetryUpdate = null;
        this.onSimulationStateChange = null;
    }

    /**
     * 初始化顆粒床佈局
     */
    init() {
        this.particles = [];
        this.heightHistory = [];
        this.timeElapsed = 0;
        
        const boxW = this.boxRight - this.boxLeft;
        const boxH = this.boxBottom - this.boxTop;
        
        // 1. 建立大顆粒 (Intruder) - 初始放置在底部中央偏上
        const intruderX = this.width / 2;
        const intruderY = this.boxBottom - this.intruderRadius - 5;
        this.intruder = new GrainParticle(intruderX, intruderY, this.intruderRadius, this.intruderDensity, true);
        this.particles.push(this.intruder);
        
        // 2. 建立小顆粒 (Grains) - 格狀排列以防重疊爆炸，並加入細微擾動
        const rG = this.grainRadius;
        const colWidth = rG * 2.1;
        const rowHeight = rG * 2.1;
        const cols = Math.floor((boxW - rG * 2) / colWidth);
        const rows = 12; // 堆疊層數
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                // 計算格子座標
                const gx = this.boxLeft + rG + col * colWidth + (row % 2 === 0 ? rG * 0.5 : 0);
                const gy = this.boxBottom - rG - 5 - row * rowHeight;
                
                // 檢查是否與大顆粒重疊
                const dx = gx - this.intruder.x;
                const dy = gy - this.intruder.y;
                const dist = Math.hypot(dx, dy);
                
                // 如果沒有重疊，才放入小顆粒
                if (dist > (this.intruderRadius + rG + 2)) {
                    // 隨機擾動 10% 的半徑，創造不規則堅果堆感
                    const randomRadius = rG * (0.85 + Math.random() * 0.3);
                    // 顆粒密度設定為基準 1.0
                    const p = new GrainParticle(gx, gy, randomRadius, 1.0, false);
                    this.particles.push(p);
                }
            }
        }
        
        this.draw();
        this.updateTelemetry();
    }

    /**
     * 變更獨立參數並重新套用 (不重置整個顆粒床)
     */
    applyParameters(params) {
        if (params.frequency !== undefined) this.frequency = Number(params.frequency);
        if (params.amplitude !== undefined) this.amplitude = Number(params.amplitude);
        if (params.convectionEnabled !== undefined) this.convectionEnabled = Boolean(params.convectionEnabled);
        if (params.bounceEnabled !== undefined) this.bounceEnabled = Boolean(params.bounceEnabled);
        
        let needReset = false;
        
        if (params.intruderDensity !== undefined) {
            this.intruderDensity = Number(params.intruderDensity);
            if (this.intruder) {
                this.intruder.density = this.intruderDensity;
                this.intruder.mass = Math.PI * this.intruder.r * this.intruder.r * this.intruderDensity;
                this.intruder.updateColor();
            }
        }
        
        if (params.intruderRadius !== undefined && Number(params.intruderRadius) !== this.intruderRadius) {
            this.intruderRadius = Number(params.intruderRadius);
            needReset = true; // 尺寸改變需要重排顆粒床
        }
        
        if (params.grainRadius !== undefined && Number(params.grainRadius) !== this.grainRadius) {
            this.grainRadius = Number(params.grainRadius);
            needReset = true; // 尺寸改變需要重排顆粒床
        }
        
        if (needReset) {
            this.init();
        } else {
            this.draw();
        }
    }

    /**
     * 啟動模擬
     */
    play() {
        if (!this.isPlay) {
            this.isPlay = true;
            this.startTimeStamp = performance.now() - this.timeElapsed * 1000;
            this.run();
            if (this.onSimulationStateChange) this.onSimulationStateChange("running");
        }
    }

    /**
     * 暫停模擬
     */
    pause() {
        if (this.isPlay) {
            this.isPlay = false;
            cancelAnimationFrame(this.animationId);
            if (this.onSimulationStateChange) this.onSimulationStateChange("paused");
        }
    }

    /**
     * 重置模擬
     */
    reset() {
        this.pause();
        this.init();
        if (this.onSimulationStateChange) this.onSimulationStateChange("ready");
    }

    /**
     * 模擬主循環
     */
    run() {
        if (!this.isPlay) return;
        
        // 執行 2 次物理更新以提高碰撞穩定度與穿透排除
        this.updatePhysics();
        this.updatePhysics();
        
        this.timeElapsed += 1 / 60; // 假定 60fps
        
        this.draw();
        this.updateTelemetry();
        
        this.animationId = requestAnimationFrame(() => this.run());
    }

    /**
     * 二維顆粒物理核心運算
     */
    updatePhysics() {
        // 1. 震動加速度運算 (在容器座標系中，震動表現為週期性慣性力)
        // 震動位移 y = A * sin(2*pi*f * t)
        // 慣性加速度 a_vib = A * (2*pi*f)^2 * sin(2*pi*f * t) * 縮放係數
        const omega = 2 * Math.PI * this.frequency;
        const timeScale = 0.001; // 調整物理時間步長
        const vibFactor = 0.00015; // 震動力係數調校
        const vibAccel = this.amplitude * Math.pow(omega, 2) * Math.sin(omega * this.timeElapsed) * vibFactor;
        
        const currentGravity = this.gravity + vibAccel;
        
        // 2. 套用外力（重力與震動慣性力）與摩擦流場
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            
            // 套用重力與震動慣性
            p.vy += currentGravity;
            
            // 速度衰減 (空氣微弱阻力)
            p.vx *= 0.99;
            p.vy *= 0.99;
            
            // 3. 邊界對流機制模擬 (Granular Convection)
            // 當震動加速度向上時 (vibAccel < 0)，容器邊緣的顆粒受到牆面摩擦力作用向下漂移
            // 同時在邊緣施加向內的推力，在中央施加向上的推力，自然驅動對流環
            if (this.convectionEnabled && this.isPlay) {
                const isAcceleratingUp = vibAccel < 0;
                if (isAcceleratingUp) {
                    const edgeDist = p.r * 2.5;
                    // 左側牆壁對流層
                    if (p.x < this.boxLeft + edgeDist) {
                        p.vy += 0.06; // 向下流動
                        p.vx += 0.015; // 向中央擠壓
                    }
                    // 右側牆壁對流層
                    else if (p.x > this.boxRight - edgeDist) {
                        p.vy += 0.06; // 向下流動
                        p.vx -= 0.015; // 向中央擠壓
                    }
                    // 中央上升層 (只推小顆粒以維持物理真實，大顆粒靠碰撞與浮力升起)
                    else if (!p.isIntruder && p.y > this.boxTop + 50) {
                        p.vy -= 0.02; // 中央緩緩浮升
                    }
                }
            }
        }

        // 4. 處理顆粒與邊界牆壁碰撞
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            
            // 底部碰撞
            if (p.y > this.boxBottom - p.r) {
                p.y = this.boxBottom - p.r;
                p.vy = -Math.abs(p.vy) * this.boundaryRestitution;
                p.vx *= 0.8; // 地面摩擦力
            }
            // 頂部邊界 (通常頂部開放，但做保護防飛出)
            if (p.y < this.boxTop + p.r) {
                p.y = this.boxTop + p.r;
                p.vy = Math.abs(p.vy) * this.boundaryRestitution;
            }
            // 左側牆碰撞
            if (p.x < this.boxLeft + p.r) {
                p.x = this.boxLeft + p.r;
                p.vx = Math.abs(p.vx) * this.boundaryRestitution;
            }
            // 右側牆碰撞
            if (p.x > this.boxRight - p.r) {
                p.x = this.boxRight - p.r;
                p.vx = -Math.abs(p.vx) * this.boundaryRestitution;
            }
        }

        // 5. 處理顆粒間彈性/非彈性碰撞 (若啟用)
        if (this.bounceEnabled) {
            // 經典雙重迴圈碰撞排除
            for (let i = 0; i < this.particles.length; i++) {
                const p1 = this.particles[i];
                for (let j = i + 1; j < this.particles.length; j++) {
                    const p2 = this.particles[j];
                    
                    const dx = p2.x - p1.x;
                    const dy = p2.y - p1.y;
                    const minDist = p1.r + p2.r;
                    const distSq = dx * dx + dy * dy;
                    
                    if (distSq < minDist * minDist) {
                        const dist = Math.sqrt(distSq);
                        const overlap = minDist - dist;
                        
                        // A. 排除位置穿透 (Relaxation / Positional Correction)
                        // 根據質量反比推開顆粒，以維持重而密物體的動量穩定
                        const totalMass = p1.mass + p2.mass;
                        const ratio1 = p2.mass / totalMass;
                        const ratio2 = p1.mass / totalMass;
                        
                        const nx = dx / (dist || 1);
                        const ny = dy / (dist || 1);
                        
                        // 推開位置
                        p1.x -= nx * overlap * ratio1;
                        p1.y -= ny * overlap * ratio1;
                        p2.x += nx * overlap * ratio2;
                        p2.y += ny * overlap * ratio2;
                        
                        // B. 計算碰撞後速度 (Impulse Resolution)
                        // 相對速度
                        const rvx = p2.vx - p1.vx;
                        const rvy = p2.vy - p1.vy;
                        
                        // 在法線方向的相對速度投影
                        const velAlongNormal = rvx * nx + rvy * ny;
                        
                        // 只有當兩者朝向彼此運動時才進行速度修正，避免拉扯
                        if (velAlongNormal < 0) {
                            // 計算衝量
                            const impulseScalar = -(1 + this.restitution) * velAlongNormal / (1/p1.mass + 1/p2.mass);
                            
                            // 套用衝量
                            p1.vx -= (impulseScalar / p1.mass) * nx;
                            p1.vy -= (impulseScalar / p1.mass) * ny;
                            p2.vx += (impulseScalar / p2.mass) * nx;
                            p2.vy += (impulseScalar / p2.mass) * ny;
                        }
                    }
                }
            }
        }
    }

    /**
     * 更新並繪製遙測數據 (大顆粒位置比例)
     */
    updateTelemetry() {
        if (!this.intruder) return;
        
        // 尋找當前最高的顆粒高度 (小顆粒表面的最高 y 座標)
        let topGrainY = this.boxBottom;
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (!p.isIntruder && p.y < topGrainY) {
                topGrainY = p.y;
            }
        }
        
        // 大顆粒所屬高度區間百分比 (以底部為 0%，最高顆粒層表面為 100%)
        const totalHeight = this.boxBottom - topGrainY;
        const intruderPos = this.boxBottom - this.intruder.y;
        
        let heightPercent = 0;
        if (totalHeight > 0) {
            heightPercent = intruderPos / totalHeight;
            // 限幅在 0 ~ 1 之間
            heightPercent = Math.max(0, Math.min(1, heightPercent));
        }
        
        // 將數據推入監控歷史
        if (this.isPlay) {
            this.heightHistory.push({
                time: this.timeElapsed,
                percent: heightPercent
            });
            
            // 超過上限移除最早的點
            if (this.heightHistory.length > this.maxHistoryPoints) {
                this.heightHistory.shift();
            }
        }
        
        // 狀態文字判定
        let statusStr = "穩定期";
        if (this.isPlay) {
            // 計算最近的上升速度趨勢
            if (this.heightHistory.length > 20) {
                const recent = this.heightHistory[this.heightHistory.length - 1].percent;
                const older = this.heightHistory[this.heightHistory.length - 20].percent;
                const diff = recent - older;
                
                if (diff > 0.05) statusStr = "大顆粒向上浮升中 (BNE)";
                else if (diff < -0.05) statusStr = "大顆粒沉降底部中 (RBNE)";
                else if (recent > 0.88) statusStr = "大顆粒已抵達表面頂層";
                else if (recent < 0.12) statusStr = "大顆粒滯留底部層";
                else statusStr = "顆粒分離動態平衡中";
            } else {
                statusStr = "引擎計算中...";
            }
        } else {
            statusStr = "已暫停。調整參數後再次開始。";
        }
        
        // 觸發 UI 更新回呼
        if (this.onTelemetryUpdate) {
            this.onTelemetryUpdate({
                heightPercent: (heightPercent * 100).toFixed(1),
                time: this.timeElapsed.toFixed(1),
                status: statusStr,
                history: this.heightHistory
            });
        }
    }

    /**
     * 繪製畫布所有物件
     */
    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);
        
        // 1. 繪製容器外框 (毛玻璃搭配微光霓虹邊框)
        ctx.save();
        ctx.lineWidth = 4;
        
        // 建立漸層邊框色
        const borderGlow = ctx.createLinearGradient(0, this.boxTop, 0, this.boxBottom);
        borderGlow.addColorStop(0, "#00f2fe");
        borderGlow.addColorStop(1, "#9b51e0");
        ctx.strokeStyle = borderGlow;
        
        ctx.shadowColor = "rgba(0, 242, 254, 0.2)";
        ctx.shadowBlur = 10;
        
        // 繪製容器矩形
        ctx.beginPath();
        ctx.rect(this.boxLeft, this.boxTop, this.boxRight - this.boxLeft, this.boxBottom - this.boxTop);
        ctx.stroke();
        
        // 繪製容器底部基座座標
        ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
        ctx.fillRect(this.boxLeft, this.boxBottom, this.boxRight - this.boxLeft, 10);
        ctx.restore();
        
        // 2. 繪製對流流場引導箭頭 (當播放且開啟對流時)
        if (this.convectionEnabled && this.isPlay) {
            ctx.save();
            ctx.strokeStyle = "rgba(0, 242, 254, 0.12)";
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            
            // 左側對流環
            ctx.beginPath();
            ctx.ellipse(this.boxLeft + 40, (this.boxTop + this.boxBottom)/2, 25, 80, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            // 右側對流環
            ctx.beginPath();
            ctx.ellipse(this.boxRight - 40, (this.boxTop + this.boxBottom)/2, 25, 80, 0, 0, Math.PI * 2);
            ctx.stroke();
            
            ctx.restore();
        }

        // 3. 繪製背景小顆粒
        for (let i = 0; i < this.particles.length; i++) {
            const p = this.particles[i];
            if (p.isIntruder) continue; // 大顆粒最後畫，確保蓋在上面
            
            ctx.save();
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
            
            // 加點微小的立體陰影
            ctx.strokeStyle = "rgba(0, 0, 0, 0.15)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
        }

        // 4. 繪製大顆粒 (巴西堅果 Intruder)
        if (this.intruder) {
            const p = this.intruder;
            ctx.save();
            
            // 外圍發光環
            ctx.shadowColor = p.glowColor;
            ctx.shadowBlur = 15;
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.fill();
            
            // 消除外圍發光以繪製內圈
            ctx.shadowBlur = 0;
            
            // 內圈漸層亮區 (立體感)
            const radGrad = ctx.createRadialGradient(
                p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.1,
                p.x, p.y, p.r
            );
            radGrad.addColorStop(0, "rgba(255, 255, 255, 0.35)");
            radGrad.addColorStop(0.5, "transparent");
            radGrad.addColorStop(1, "rgba(0, 0, 0, 0.4)");
            
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = radGrad;
            ctx.fill();
            
            // 描邊
            ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // 核心標題文字
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 11px Outfit, Inter, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            
            // 根據不同密度印出標籤
            let label = "巴西堅果";
            if (p.density >= 2.5) label = "鐵球 (RBNE)";
            else if (p.density <= 0.6) label = "保麗龍球";
            
            ctx.fillText(label, p.x, p.y - 1);
            
            // 微妙顯示其密度比
            ctx.font = "9px Fira Code, monospace";
            ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
            ctx.fillText(`D: ${p.density.toFixed(1)}x`, p.x, p.y + 11);
            
            ctx.restore();
        }
        
        // 5. 繪製容器震動動態提示 (在最底端繪製一個箭頭顯示震動頻率)
        if (this.isPlay) {
            ctx.save();
            ctx.font = "10px Outfit, Inter, sans-serif";
            ctx.fillStyle = "rgba(0, 242, 254, 0.5)";
            ctx.textAlign = "center";
            
            const offset = 5 * Math.sin(2 * Math.PI * this.frequency * this.timeElapsed);
            ctx.fillText(`SHAKING: ${this.frequency.toFixed(1)} Hz`, this.width / 2, this.boxBottom + 25 + offset);
            ctx.restore();
        }
    }
}
