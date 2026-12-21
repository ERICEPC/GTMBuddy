# allFDE 公开预览

本目录提供官网公开页面、行业矩阵、方案目录和翻页交互。运行以下命令后打开[首页](http://127.0.0.1:8080/#/home)或[方案目录](http://127.0.0.1:8080/#/solutions/catalog)。

~~~sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory frontend
~~~

页面从官网加载部分公开图片。方案使用示意封面。企业登录、各 Buddy 的资料与使用入口、资源目录、预约和下载在 [allfde.com](https://allfde.com/) 完成，由官网校验权限。此预览不收集登录信息，也不包含业务后端或原始客户材料。
