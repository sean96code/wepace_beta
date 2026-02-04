// 配速策略计算器
document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('paceForm');
    form.addEventListener('submit', handleCalculate);
});

function handleCalculate(e) {
    e.preventDefault();
    
    // 获取输入值
    const distance = parseInt(document.getElementById('distance').value);
    const hours = parseInt(document.getElementById('hours').value) || 0;
    const minutes = parseInt(document.getElementById('minutes').value) || 0;
    const seconds = parseInt(document.getElementById('seconds').value) || 0;
    const paceRange = parseInt(document.getElementById('paceRange').value);
    
    // 验证输入
    if (!validateInput(distance, hours, minutes, seconds, paceRange)) {
        return;
    }
    
    // 计算配速策略
    const strategy = calculatePaceStrategy(distance, hours, minutes, seconds, paceRange);
    
    // 显示结果
    displayResults(strategy, distance, hours, minutes, seconds);
}

function validateInput(distance, hours, minutes, seconds, paceRange) {
    if (isNaN(distance) || distance < 1 || distance > 100) {
        alert('请输入 1-100 之间的整数公里数');
        return false;
    }
    
    if (isNaN(paceRange) || paceRange < 1 || paceRange > 300) {
        alert('配速变化范围请输入 1-300 之间的秒数');
        return false;
    }
    
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    if (totalSeconds <= 0) {
        alert('请输入有效的目标成绩');
        return false;
    }
    
    // 检查配速是否合理（最快配速不能为负或太离谱）
    const avgPace = totalSeconds / distance;
    if (avgPace - paceRange <= 0) {
        alert('配速变化范围过大，会导致配速不合理，请减小配速变化范围');
        return false;
    }
    
    return true;
}

function calculatePaceStrategy(distance, hours, minutes, seconds, paceRange) {
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    const avgPace = totalSeconds / distance; // 平均每公里秒数（可能是小数）
    
    const kilometers = [];
    const middle = (distance + 1) / 2; // 中间点
    
    // 第一步：计算每公里的理论配速（带小数）
    for (let km = 1; km <= distance; km++) {
        const normalizedPosition = (km - middle) / (middle - 1);
        const paceOffset = -normalizedPosition * paceRange;
        const kmPace = avgPace + paceOffset;
        kilometers.push({
            km: km,
            exactPace: kmPace,  // 保存精确值
            pace: kmPace,       // 将取整后的值
            isMiddle: Math.abs(normalizedPosition) < 0.5
        });
    }
    
    // 第二步：对称地取整配速，保持对称性
    // 对于距离为 n 的比赛，第 i 公里和第 (n+1-i) 公里应该关于中间对称
    for (let i = 0; i < Math.ceil(distance / 2); i++) {
        const j = distance - 1 - i; // 对称位置
        
        if (i === j) {
            // 中间公里（奇数距离时）
            kilometers[i].pace = Math.round(kilometers[i].exactPace);
        } else {
            // 对称的一对公里
            const avgOfPair = (kilometers[i].exactPace + kilometers[j].exactPace) / 2;
            // 这对的总和应该等于 2 * avgOfPair
            // 取整后，保持它们的和尽可能接近理论值
            const sumExact = kilometers[i].exactPace + kilometers[j].exactPace;
            const sumRounded = Math.round(sumExact);
            
            // 分配取整后的值，保持对称性
            const halfDiff = (kilometers[i].exactPace - kilometers[j].exactPace) / 2;
            let paceI = Math.round(avgOfPair + halfDiff);
            let paceJ = Math.round(avgOfPair - halfDiff);
            
            // 确保它们的和等于目标总和
            const currentSum = paceI + paceJ;
            const diff = sumRounded - currentSum;
            if (diff !== 0) {
                // 调整较大的那个值
                if (paceI > paceJ) {
                    paceI += diff;
                } else {
                    paceJ += diff;
                }
            }
            
            kilometers[i].pace = paceI;
            kilometers[j].pace = paceJ;
        }
    }
    
    // 第三步：调整总时间使其精确匹配目标
    return adjustToTotalTimeSymmetric(kilometers, totalSeconds);
}

function adjustToTotalTimeSymmetric(kilometers, targetTotalSeconds) {
    const distance = kilometers.length;
    
    // 计算当前总时间
    let currentTotal = 0;
    for (let k of kilometers) {
        currentTotal += k.pace;
    }
    
    // 计算需要调整的秒数
    let diff = targetTotalSeconds - currentTotal;
    
    // 对称地调整配速，保持对称性
    // 从中间向两边扩散调整
    let left = Math.floor((distance - 1) / 2);
    let right = Math.ceil((distance - 1) / 2);
    
    while (diff !== 0 && left >= 0) {
        const adjustment = diff > 0 ? 1 : -1;
        
        if (left === right) {
            // 中间公里（奇数距离）
            kilometers[left].pace += adjustment;
            diff -= adjustment;
        } else {
            // 对称的一对
            kilometers[left].pace += adjustment;
            kilometers[right].pace += adjustment;
            diff -= adjustment * 2;
        }
        
        left--;
        right++;
    }
    
    // 如果还有剩余误差（理论上不应该有），分配到任意位置
    if (diff !== 0) {
        for (let k of kilometers) {
            if (diff === 0) break;
            const adjustment = diff > 0 ? 1 : -1;
            k.pace += adjustment;
            diff -= adjustment;
        }
    }
    
    // 计算累计用时
    let cumulativeTime = 0;
    for (let k of kilometers) {
        cumulativeTime += k.pace;
        k.cumulativeTime = cumulativeTime;
    }
    
    return kilometers;
}

function displayResults(strategy, distance, hours, minutes, seconds) {
    // 隐藏输入卡片，显示结果卡片
    document.getElementById('inputCard').classList.add('hidden');
    document.getElementById('resultCard').classList.remove('hidden');
    
    // 重置祝贺消息动画
    const congratsMessage = document.getElementById('congratsMessage');
    congratsMessage.style.animation = 'none';
    congratsMessage.offsetHeight; // 触发重绘
    congratsMessage.style.animation = 'congratsSlideIn 0.8s ease forwards';
    
    // 更新摘要
    document.getElementById('summaryDistance').textContent = distance + ' km';
    document.getElementById('summaryTime').textContent = formatTime(hours, minutes, seconds);
    
    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    const avgPace = totalSeconds / distance;
    document.getElementById('summaryPace').textContent = formatPace(avgPace);
    
    // 填充表格
    const tbody = document.getElementById('paceTableBody');
    tbody.innerHTML = '';
    
    strategy.forEach((item, index) => {
        const row = document.createElement('tr');
        if (index === Math.floor((distance - 1) / 2) || 
            (distance % 2 === 0 && index === Math.floor(distance / 2))) {
            row.classList.add('pace-avg');
        }
        
        row.innerHTML = `
            <td><strong>第 ${item.km} 公里</strong></td>
            <td>${formatPace(item.pace)}</td>
            <td>${formatDuration(item.pace)}</td>
            <td>${formatDuration(item.cumulativeTime)}</td>
        `;
        tbody.appendChild(row);
    });
    
    // 绘制图表
    drawChart(strategy);
}

function formatTime(hours, minutes, seconds) {
    if (hours > 0) {
        return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function formatDuration(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = Math.round(totalSeconds % 60);
    return `${m}分${String(s).padStart(2, '0')}秒`;
}

function formatPace(paceSeconds) {
    const m = Math.floor(paceSeconds / 60);
    const s = Math.round(paceSeconds % 60);
    return `${m}'${String(s).padStart(2, '0')}"`;
}

function showInput() {
    document.getElementById('resultCard').classList.add('hidden');
    document.getElementById('inputCard').classList.remove('hidden');
}

// 显示关于弹窗
function showAbout() {
    const modal = document.getElementById('aboutModal');
    modal.classList.remove('hidden');
    // 触发重绘以启动过渡动画
    modal.offsetHeight;
    modal.style.opacity = '1';
}

// 隐藏关于弹窗
function hideAbout() {
    const modal = document.getElementById('aboutModal');
    modal.style.opacity = '0';
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 300);
}

// 点击弹窗外部关闭
window.onclick = function(event) {
    const modal = document.getElementById('aboutModal');
    if (event.target === modal) {
        hideAbout();
    }
}

// 绘制配速变化图
function drawChart(strategy) {
    const canvas = document.getElementById('paceChart');
    const ctx = canvas.getContext('2d');
    
    // 设置画布尺寸
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = 200 * dpr;
    ctx.scale(dpr, dpr);
    
    const width = rect.width;
    const height = 200;
    const padding = { top: 30, right: 20, bottom: 40, left: 50 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    
    // 清空画布
    ctx.clearRect(0, 0, width, height);
    
    // 计算Y轴范围
    const paces = strategy.map(s => s.pace);
    const minPace = Math.min(...paces);
    const maxPace = Math.max(...paces);
    const yRange = maxPace - minPace || 1;
    const yMin = minPace - yRange * 0.1;
    const yMax = maxPace + yRange * 0.1;
    
    // 绘制网格线
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    
    for (let i = 0; i <= 4; i++) {
        const y = padding.top + (chartHeight / 4) * i;
        ctx.beginPath();
        ctx.moveTo(padding.left, y);
        ctx.lineTo(width - padding.right, y);
        ctx.stroke();
    }
    
    // 绘制Y轴标签
    ctx.fillStyle = '#64748b';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    
    for (let i = 0; i <= 4; i++) {
        const value = yMax - (yMax - yMin) * (i / 4);
        const y = padding.top + (chartHeight / 4) * i;
        ctx.fillText(formatPace(value), padding.left - 8, y);
    }
    
    // 绘制X轴标签
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const step = Math.max(1, Math.floor(strategy.length / 10));
    
    for (let i = 0; i < strategy.length; i += step) {
        const x = padding.left + (i / (strategy.length - 1)) * chartWidth;
        ctx.fillText(strategy[i].km + 'k', x, height - padding.bottom + 8);
    }
    
    // 绘制曲线
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    
    strategy.forEach((item, index) => {
        const x = padding.left + (index / (strategy.length - 1)) * chartWidth;
        const y = padding.top + chartHeight - ((item.pace - yMin) / (yMax - yMin)) * chartHeight;
        
        if (index === 0) {
            ctx.moveTo(x, y);
        } else {
            // 使用贝塞尔曲线使线条更平滑
            const prevX = padding.left + ((index - 1) / (strategy.length - 1)) * chartWidth;
            const prevY = padding.top + chartHeight - ((strategy[index - 1].pace - yMin) / (yMax - yMin)) * chartHeight;
            const cpX = (prevX + x) / 2;
            ctx.quadraticCurveTo(cpX, prevY, (cpX + x) / 2, (prevY + y) / 2);
            ctx.quadraticCurveTo(x, y, x, y);
        }
    });
    
    ctx.stroke();
    
    // 绘制数据点
    strategy.forEach((item, index) => {
        if (index % Math.max(1, Math.floor(strategy.length / 20)) === 0 || 
            index === strategy.length - 1) {
            const x = padding.left + (index / (strategy.length - 1)) * chartWidth;
            const y = padding.top + chartHeight - ((item.pace - yMin) / (yMax - yMin)) * chartHeight;
            
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(x, y, 5, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = '#2563eb';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    });
    
    // 标题
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('配速变化曲线', width / 2, 8);
}

// 窗口大小改变时重绘图表
window.addEventListener('resize', function() {
    const resultCard = document.getElementById('resultCard');
    if (!resultCard.classList.contains('hidden')) {
        // 如果有数据，重绘图表
        const canvas = document.getElementById('paceChart');
        if (canvas) {
            // 触发重绘
            const event = new Event('submit');
            document.getElementById('paceForm').dispatchEvent(event);
        }
    }
});
