---
title:
  zh: 校园网Drcom自动登录脚本(OpenWRT适用)
  en: An Auto-Login Script for Drcom Campus Networks (Works on OpenWrt)
  ja: "Drcomキャンパスネットワーク自動ログインスクリプト（OpenWrt対応）"
summary:
  zh: 抓取 Drcom 校园网认证请求，写成检测断网后自动 curl 登录的 shell 脚本，再交给 crontab 每分钟执行，适用于 OpenWRT。
  en: Capture the Drcom portal's login request, turn it into a shell script that logs in with curl whenever the network drops, and let crontab run it every minute — on OpenWrt or any Linux box.
  ja: "Drcom認証リクエストを取得し、回線切断を検知したらcurlで自動ログインするシェルスクリプトを作成。OpenWrtやLinuxのcrontabで毎分実行する手順。"
date: 2022-09-04
tags: [Web]
topics: [self-hosting]
cover: ./cover.jpg
lang: zh
detailsAltered: true
aiAssisted: true
notion: 1343fe3de6dc809f9f57cfce0e29a261
draft: true
---

# 前言

Fucking Dr.com in an elegant way

<s>优雅地淦翻校园网认证Dr.com(D版)</s>

<b>各学校系统略有不同，请先确认你的Dr.com版本(D版，P版，X版)</b>

<b>本人只做了很肤浅的研究，不回答任何技术问题，如果有任何建议请发Issue</b>

# Step1.

连接校园网，打开Chrome并进入校园网认证界面

`F12`进入开发者模式，勾选<b>Network</b>，再勾选<b>Preserve log</b>

输入账号并登录

找到login?callback开头的记录，右键点击，Copy - Copy as curl(bash)

# Step2.

打开终端，新建login.sh

`vi login.sh`

编辑脚本(以我校为例)

```bash
#!/bin/bash
#判断是否能连通百度
ping -c5 baidu.com &>/dev/null
if [ $? -ne  0 ]
then
#执行curl登录命令，结合刚才复制的curl修改
        curl 'http://地址/drcom/login?callback=dr1004&DDDDD=账号%40cmcc&upass=密码&0MKKey=123456&R1=0&R3=0&R6=0&para=00&v6ip=&v=9102'
fi
```

shift+冒号，输入`wq!!`退出并保存

# Step3.

赋予权限

`chmod +X ./login.sh`

复制login.sh到/usr/bin

`mv ./login.sh /usr/bin`

# Step4.

将脚本加入crontab定时任务

```txt
#每分钟执行一次
* * * * * /usr/bin/login.sh
```

<s>corntab怎么用请自搜，懒得写了</s>
