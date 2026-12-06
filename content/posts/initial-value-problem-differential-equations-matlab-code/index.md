---
title:
  zh: 微分方程初值问题及matlab代码
  en: Initial Value Problems for ODEs, with MATLAB Code
  ja: "微分方程式の初期値問題とMATLABコード"
summary:
  zh: 一阶常微分方程初值问题的三种数值解法：欧拉法、改进欧拉公式与四阶龙格-库塔法，附公式推导结果与 MATLAB 实现。
  en: "Three numerical methods for first-order initial value problems — Euler's method, the improved Euler formula and fourth-order Runge–Kutta — with formulas and MATLAB implementations."
  ja: "1階常微分方程式の初期値問題に対する3つの数値解法——オイラー法、改良オイラー法、4次ルンゲ＝クッタ法——の数式とMATLAB実装を解説。"
date: 2022-10-26
tags: [Math]
topics: [math-modeling]
cover: ./cover.jpg
lang: zh
detailsAltered: true
aiAssisted: true
notion: 1343fe3de6dc8069999bf0d4ec555ae4
draft: true
---

# 前言

科学计算中常遇到一阶微分方程的初值问题:

$$
y' = f(x,y), x\in[x_0,b],\\
y(x_0) = y_0.
$$

以下介绍几种常用方法

# 欧拉法

### 公式

经过推导可以得到公式

$$y_{n+1} = y_n+hf(x_n,y_n)$$

### 代码

matlab代码如下

<code>eular.m</code>

```matlab
syms x;
x=input('x0='); %初始值x0
y=input('y(x0)='); %初始值y0
f(x,y)=input('dy/dx='); %输入y'
h=input('h='); %步长
t=input('x_final=')-x/h; %x的目标值
for i=1:t
    y=y+h*f(x,y);
    x=x+h;
    disp(['x' num2str(i) '=' num2str(roundn(x,-4))]); %保留4位小数
    disp(['y' num2str(i) '=' num2str(roundn(y,-4))]);
end
```

# 改进欧拉公式

### 公式

经过推导可以得到公式

$$
y_p = y_n+hf(x_n,y_n),\\
y_c = y_n+hf(x_{n+1},y_p), \\
y_{n+1} = \frac{1}{2}(y_p+y_c).
$$

### 代码

matlab代码如下

<code>improved_eular.m</code>

```matlab
syms x;
x=input('x0='); %初始值x0
y=input('y(x0)='); %初始值y0
f(x,y)=input('dy/dx='); %输入y'
h=input('h='); %步长
t=input('x_final=')-x/h; %x的目标值
fp=@(x,y) y+h*f(x,y);
fc=@(x,y) y+h*f(x+h,fp(x,y));
for i=1:t
    y=1/2*(fp(x,y)+fc(x,y));
    x=x+h;
    disp(['x' num2str(i) '=' num2str(roundn(x,-4))]); %保留4位小数
    disp(['y' num2str(i) '=' num2str(roundn(y,-4))]);
end
```

# 四阶龙格-库塔法(RK)

### 公式

$$
y_{n+1} = y_n+\frac{h}{6}(K_1+2K_2+2K_3+K_4),\\
K_1 = f(x_n,y_n),\\
K_2 = f(x_n+\frac{h}{2},y_n+\frac{h}{2}K_1),\\
K_3 = f(x_n+\frac{h}{2},y_n+\frac{h}{2}K_2),\\
K_4 = f(x_n+h,y_n+hK_3).
$$

### 代码

`RK_4.m`

```matlab
syms x;
x=input('x0='); %初始值x0
y=input('y(x0)='); %初始值y0
f(x,y)=input('dy/dx='); %输入y'
h=input('h='); %步长
t=input('x_final=')-x/h; %x的目标值
K1=@(x,y) f(x,y);
K2=@(x,y) f(x+h/2,y+h/2*K1(x,y));
K3=@(x,y) f(x+h/2,y+h/2*K2(x,y));
K4=@(x,y) f(x+h,y+h*K3(x,y));
for i=1:t
    y=y+h/6*(K1(x,y)+2*K2(x,y)+2*K3(x,y)+K4(x,y));
    x=x+h;
    disp(['x' num2str(i) '=' num2str(roundn(x,-4))]);
    disp(['y*' num2str(i) '=' num2str(roundn(y,-4))]);
    ya=1/3*exp(-50*x)+x^2;
    disp(['y' num2str(i) '=' num2str(roundn(ya,-4))]);
    disp(['delta=' num2str(abs(ya-y))]);
end
```

# 项目地址

本文代码已上传至GitHub
