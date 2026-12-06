---
title:
  zh: 群晖NAS折腾笔记：FRP内网穿透&FTP
  en: "Synology NAS Notes: FRP Tunnelling and FTP"
  ja: "Synology NAS活用メモ：FRPトンネリングとFTP"
summary:
  zh: 本文介绍了如何在群晖NAS上配置FRP内网穿透和FTP服务。使用SakuraFrp服务进行内网穿透，并提供了FTP和SFTP的开启教程及连接方法，包括Windows和Linux的连接命令和文件操作指令。
  en: Setting up FRP tunnelling and FTP on a Synology NAS — using SakuraFrp for the tunnel, enabling FTP and SFTP, and connecting and moving files from Windows and Linux.
  ja: "Synology NASでSakuraFrpによる外部公開とFTP/SFTPサーバーを構築する手順、およびWindows・Linuxからの接続とファイル操作コマンドを紹介。"
date: 2023-07-07
tags: [Device]
topics: [self-hosting]
cover: ./cover.jpg
lang: zh
detailsAltered: true
aiAssisted: true
notion: 1343fe3de6dc80d8a863cc40e60a084c
draft: true
---

在今年年初我购入了j4125工控机

![j4125](https://s2.loli.net/2023/07/05/H1EQGhWZrdIO2Y7.png)

目前这台的配置是exsi主系统，虚拟机中的子系统是Windows 10，OpenWRT，群晖，也就是NAS+软路由+主机的三合一配置

其实在这篇文章之前应该还有组装篇和系统安装篇，之前一直没写，先鸽着

---

# FRP内网穿透配置篇

考虑到国内很难买到便宜的大带宽服务器，而用国外的服务器做穿透也很难满足速度和延迟要求，再加上服务端配置可能比较困难，所以我直接使用的SakuraFrp的服务，并且这家服务也有现成的群晖套件可以直接使用

![SakuraFrp群晖套件](https://s2.loli.net/2023/07/07/ikqfc2CNDRAjFpy.png)

官网：[https://www.natfrp.com/](https://www.natfrp.com/)

官网注册需要实名验证，每天签到可以领免费流量，如果你的需求量不大的话，一个月十几GB足够使用了

矿神群晖SPK套件中心下载：[https://imnks.com/1780.html](https://imnks.com/1780.html)

先安装套件中心，再在套件中心中下载安装SakuraFrp的套件

具体的穿透教程可以参考 [https://imnks.com/1842.html](https://imnks.com/1842.html)

# FTP开启教程

SakuraFrp官网上不推荐使用FTP协议，而是推荐使用SFTP

打开控制面板-文件服务

![控制面板](https://s2.loli.net/2023/07/07/Hpurc7ExtRzego2.png)

选择FTP，勾选SFTP，默认22端口，可以自定义

![SFTP](https://s2.loli.net/2023/07/07/LGCNoDl9vSBMzxT.png)

在SakuraFrp中开启对应端口的隧道即可

# 连接SFTP

### windows

在文件管理器中输入`ftp:\\IP:端口`即可访问

登陆账号即可

### linux端

连接命令如下

```bash
sftp -oPort 端口 用户名@IP
```

连接成功后，命令行会变成如下界面

```txt
sftp>
```

以下命令是操作上传和下载：

```bash
# 下载
get /*(文件/文件路径）*/ /*需要下载到本机的目录*/

# 上传
put /*（本机文件/文件路径）*/ /*需要上传到服务器的目录*/
```

![](./image.png)
