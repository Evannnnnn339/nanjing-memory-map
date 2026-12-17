# 南京记忆地图

这是一个无需后端、可直接部署到 GitHub Pages 的静态照片地图网站。

## 页面结构

- 首页是一张保存在本地的 OpenStreetMap 南京道路底图。
- 地图标出 8 个地点，共收录 35 张照片。
- 点击地点，打开该地点的照片画廊。
- 点击任意照片，可进入全屏大图并使用左右键切换。
- 页面不显示照片说明文字；地图底图随网站一同托管，运行时不需要请求第三方地图服务。

## 在本地预览

直接打开 `index.html` 即可。也可以在项目目录运行：

```bash
python3 -m http.server 8000
```

随后访问 `http://localhost:8000/`。

## 部署到 GitHub Pages

1. 在 GitHub 新建一个公开仓库，例如 `nanjing-memory-map`。
2. 把本文件夹内的全部文件上传到仓库根目录。
3. 打开仓库的 `Settings` → `Pages`。
4. 在 `Build and deployment` 中选择 `Deploy from a branch`。
5. 选择 `main` 分支和 `/ (root)`，保存。
6. 稍等片刻，访问：

```text
https://你的GitHub用户名.github.io/nanjing-memory-map/
```

页面已加入 `noindex` 和 `robots.txt`，用于请求搜索引擎不要收录。该设置只能降低被发现的机会，不能代替访问控制。

## 以后增加照片

地点与照片数量记录在 `data.js` 中。每个地点的图片位于：

```text
assets/photos/<地点 id>/
```

例如 `gulou-campus` 中：

- `01.webp` 是大图。
- `01-thumb.webp` 是画廊缩略图。
- `photoCount` 要改成该地点实际照片数量。

以后加入文字说明时，可以在 `data.js` 中为每张照片增加标题或说明，再由 `app.js` 显示，不需要重做地图。

## 地图来源与说明

道路底图来自 OpenStreetMap，地图数据由 OpenStreetMap 贡献者提供，并已压缩保存在 `assets/nanjing-basemap.webp` 中。底图仅用于作品展示，不提供实时路况，也不用于导航。
