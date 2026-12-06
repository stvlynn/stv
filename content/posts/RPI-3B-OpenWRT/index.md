---
title:
  zh: 树莓派3B+OpenWRT旁路由方案（树莓派通用）
  en: Turning a Raspberry Pi 3B into an OpenWrt Side Router
  ja: "Raspberry Pi 3BをOpenWrtサイドルーターにする手順"
summary:
  zh: 把吃灰的树莓派刷成 OpenWRT 当旁路由：下载刷入固件、初次设置、配置 LAN 口与 DHCP，以及访问变慢时的防火墙规则。
  en: "Give an idle Raspberry Pi a job as an OpenWrt side router: flash the firmware, first-time setup, LAN and DHCP configuration, and firewall rules for when browsing gets slow."
  ja: "眠っていたRaspberry PiにOpenWrtを焼いてサイドルーター化する方法。ファームウェア導入、初期設定、LANとDHCPの構成、通信が遅くなる場合のファイアウォール設定まで。"
date: 2022-09-14
tags: [Device]
topics: [self-hosting]
cover: ./cover.jpg
lang: zh
detailsAltered: true
aiAssisted: true
notion: 1343fe3de6dc802880aee23d91b5c6bc
draft: true
---

# 前言

当树莓派吃灰时，将其刷为OpenWRT用作旁路由是一个不错的方案。由于树莓派只有单网口，所以想当主路由的就别想了。

# 下载和刷入固件

首先感谢[SuLingGG](https://github.com/SuLingGG)大佬编译的树莓派OpenWRT固件

固件[下载链接](https://doc.openwrt.cc/2-OpenWrt-Rpi/1-Download/)

下载文件名包含 ext4-factory 或 squashfs-factory 的文件，例如immortalwrt-bcm27xx-bcm2710-rpi-3-ext4-factory.img.gz。squashfs 重置系统更方便，ext4 固件扩充容量更简单

安装[balenaEtcher](https://etcher.balena.io/)

使用读卡器并刷入镜像

# 初次设置

启动成功后，树莓派LED灯表现为<b>红色常亮</b>和<b>绿色闪烁</b>

<b>注意：此时不要将树莓派接入网线</b>

打开无线局域网，加入名为<b>OpenWRT</b>的无线局域网

浏览器打开[http://192.168.1.1](http://192.168.1.1/)

用户`root`，密码`password` （SSH也是这个用户和密码）

# 更改LAN口配置

登入OpenWRT后台面板后，选择<b>网络</b>-<b>接口</b>，选择<b>修改</b>

这里以小米路由器为例，如果你的主路由IP为192.168.31.1，那么可以将旁路由的IPV4地址设置为<b>192.168.31.101</b>

注意，必须是一个局域网内不冲突的IP，可以先在cmd中确认该地址无法ping通

IPV4子网掩码255.255.255.0

网关设置为主路由的IP，以小米路由器为例是192.168.31.1

DNS服务器无特殊配置选择主路由IP

若对IPV6无特殊需求则留空即可

完成DHCP配置后可以选择关闭WLAN功能

# 关于DHCP

DHCP只能由主路由或者旁路由提供，不可同时启用DHCP

## 主路由启用DHCP

主路由保持默认配置

旁路由在LAN配置处需在<b>基本设置</b>勾选<b>忽略此接口</b>

配置生效后，当设备连接无线局域网时，需手动配置

以安卓设备为例，需在WLAN选项处选择高级选项，将路由器以及DNS设置为你所配置的LAN IP

## 旁路由启用DHCP

需要先登入主路由管理后台并关闭DHCP

以小米路由器为例，登入[miwifi.com](http://miwifi.com/),选择<b>常用设置</b>-<b>局域网设置</b>-关闭<b>DHCP服务</b>

在旁路由的LAN配置处，选择<b>高级设置</b>-<b>动态DHCP</b>

# 防火墙配置

部分情况下会出现访问国内速度慢甚至打不开的情况，需要在<b>网络</b>-<b>防火墙</b>-<b>自定义规则</b>处添加iptables规则

```bash
iptables -t nat -I POSTROUTING -j MASQUERADE
```

保存配置后生效

若仍然出现速度慢的情况，需要删除以下规则

```bash
iptables -t nat -A PREROUTING -p udp --dport 53 -j REDIRECT --to-ports 53
iptables -t nat -A PREROUTING -p tcp --dport 53 -j REDIRECT --to-ports 53
```

如果以上两个方法未能解决，请尝试在 Lan 口的“物理设置”中取消“桥接接口”的打勾，并在下方的“接口”中选择“eth0”，保存并应用再试。但请注意，此时树莓派的板载无线网卡将无法使用 (有信号但无法上网)。

---

# 参考文章

叶寻的博客-[树莓派4B OpenWRT旁路由教程](https://cyrusyip.org/zh-cn/post/2021/08/30/raspberry-pi-4b-openwrt/)
