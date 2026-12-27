# Aides 的 Home Assistant 组件

[English](README.md)

## 概述 {#overview}

通过独立的只读历史连接，查看一个 Home Assistant 传感器过去 1、6、24 或 72 小时的记录。目前仅开放历史查询，房间控制、对话和房间小组件均需另行接入设备。支持英文和简体中文。

**设备控制需要 Aides 完成实例、客户端元数据、令牌身份及工具版本核验后才可使用。** 当前 Home Assistant 令牌响应本身无法证明本次登录要求的受众、主体和授权。兼容宿主上的历史连接可以独立使用。

## 功能 {#features}

- “传感器历史”显示一个传感器最近 1、6、24 或 72 小时的趋势。图表分成 24 个等长时段，显示各时段最后读数。无采样或发生断流的时段用长横线表示。图表按 UTC 标时，表格列出本地时段开始时间和 UTC 采样时间。

- “房间状态”小组件可以离线预览虚构的书房。小号显示温度，中号增加湿度和台灯状态，大号还显示照度。预览不会读取设备，实时房间读数仍暂不可用。

### 仅在设备控制获准后使用

- “房间设备（暂不可用）”显示实例、房间、读取时间、灯光状态和带单位的温度、湿度、照度、能耗、功率。灯具上报亮度时一并显示。时间为工作区主机的读取时间，Assist 快照没有每个实体的变化时间。
- “房间状态（暂不可用）”小组件只读，点开可查看对应房间。选择获准的本地模型后，可以在对话中查询房间和提议单灯更改。
- 可以开灯、关灯、把亮度设为 1% 到 100%，或应用已核对的单灯预设。执行前复查灯具，执行后重新读取状态。设备控制无法核验远端场景的所有动作，因此只显示场景名称。请在 Home Assistant 中核对和执行。

## 使用入门 {#getting-started}

1. 在兼容宿主上为目标领域启用组件。每个实例、每个房间分别绑定。确认工作区主机可访问所选 HTTPS 根地址，核对端口和租户前缀，使用可信证书。需要访问私网时单独授权。
2. 使用历史前检查 [History 与 Recorder](https://www.home-assistant.io/integrations/history/)。使用有权读取目标传感器的专用非管理员身份。在“设置 → 账户”选择“Home Assistant 历史”，绑定实例，在安全字段输入独立的[访问令牌](https://contributors.home-assistant.io/core/internals/auth-api/)。只授予 `history.read`。领域中绑定一个传感器，例如 `sensor.study_temperature`，启用“传感器历史”。

### 仅在设备控制获准后使用

1. 使用房间功能时在 Home Assistant 启用 [Model Context Protocol](https://www.home-assistant.io/integrations/mcp_server/)，仅向语音助手开放所选实体。把它们分配到名称唯一的房间，把每个实体的完整 ID 加为语音别名，显示名放在第一位。例如台灯的首个名称是“台灯”，别名为 `light.desk`。文本快照没有实体 ID，这个别名用于准确识别。
2. 登录通过审核后，在“账户”选择“Home Assistant 设备”。核对“设备控制”独立地址以 `/api/mcp/assist` 结尾，使用 OAuth 和 PKCE 登录。缺少独立地址、登录或工具时，请更新 Home Assistant 和 Aides 并确认支持情况。不要改用 MCP 主地址或管理员令牌。
3. 授予 `assist.read`，绑定一个房间，例如 `书房|light.desk=台灯|sensor.study=温度`。使用准确名称和小写 ID，同房间同类设备名称需唯一。名称可含文字、数字、空格和连字符等简单标点。每条资源最多 512 个 UTF-8 字节、16 项。按需关联页面、技能和小组件，开启所需操作。

#### 选择桥接设备

每个实例和位置单独绑定。在 Home Assistant 核对实体对应的真实设备、区域和能力。设置映射时，将显示名放在首位，再新增两个语音别名，分别为完整实体 ID 和以 `aides.` 开头的能力标记。在房间资源中使用 `@` 加同一标记，例如 `light.desk=台灯@hue.dim` 对应“台灯”、`light.desk` 和 `aides.hue.dim`。仅为自己能核实的设备设置映射。每盏灯选一个入口。Assist 不提供可跨集成比对的物理设备 ID。

实体的能力标记必须与绑定一致。缺少标记、别名冲突、位置变化、单位不符或取消开放时，房间可能显示不完整。请更正绑定或开放范围并刷新，勿通过删除标记绕过限制。页面读取时间适用于整个房间。Assist 可能缺少单个传感器的时间，请用独立授权的传感器历史核对带时间的读数。

#### 在 Home Assistant 中使用 Philips Hue

在 Home Assistant 添加 [Philips Hue](https://www.home-assistant.io/integrations/hue/)，配对所选灯桥。在原应用检查每盏灯及运动传感器的温度、照度实体。房间资源示例为 `书房|light.desk=台灯@hue.dim|sensor.lux=日照@hue.illuminance|sensor.temp=气温@hue.temperature`。单灯开关用 `@hue.power`，可调光的单灯用 `@hue.dim`。温度单位为 °C、°F 或 K，照度单位为 lx。更换灯桥后请重新核对。

Home Assistant 默认停用 Hue 房间和区域灯组。需要显示灯组时，先在 HA 启用，再单独开放并使用 `@hue.group` 及别名 `aides.hue.group`。Assist 快照无法复核组内成员，灯组只读。不要选择灯带分段，开关及调光可能影响整条灯带。组件仅使用 Home Assistant，不直连 Hue API，也不接收 Hue 凭据。

#### 在 Home Assistant 中使用 SmartThings

先确认三星账户、[所在地区是否开放 API 套餐](https://developer.smartthings.com/smartthingsapi)、套餐是否生效、剩余额度和测试位置。在 [Home Assistant 的 SmartThings 集成](https://www.home-assistant.io/integrations/smartthings/)中选择该位置。初设如需有效期为 24 小时的 Applications PAT，仅在 Home Assistant 输入。不要将三星凭据交给 Aides。重连时核对原位置，换位置前先移除旧绑定和别名并重新选择设备。

单灯开关用 `@smartthings.power`，可调光的单灯用 `@smartthings.dim`。不要给灯组、插座、普通开关或关联多路负载的灯加这些标记。调光前单独开灯并刷新，确认读到亮度。温度传感器用 `@smartthings.temperature`（°C、°F 或 K），相对湿度用 `@smartthings.humidity`（%）。例如绑定 `Study|light.desk=Desk@smartthings.dim|sensor.air=Air@smartthings.temperature|sensor.hum=Humidity@smartthings.humidity`，给 Desk 设置两个语音别名 `light.desk` 和 `aides.smartthings.dim`，其他实体也按自身 ID 和能力设置。别名记录个人选择，Assist 无法独立验证厂商和 SmartThings 位置，需在 HA 核对原设备与位置。反馈延迟时先在 HA 查看实态并刷新，再决定是否重新申请操作。停用时先在 Aides 断开，再到 HA 取消不需要的实体暴露、别名和集成。

## 示例 {#examples}

- 在“传感器历史”选六小时。出现缺测时检查 Recorder 和网络。传感器已移除、历史服务不可用、没有记录会分别显示。

### 仅在设备控制获准后使用

- 询问“书房还有哪盏灯亮着？”或“Which study lights are still on?”。核对实例、房间、读取时间和缺失设备。数据不完整时不能断定所有灯都已关闭。
- 选中台灯，输入 60，核对实体 ID 和 60% 的目标亮度再批准。若授权或快照有变化，先重新读取。映射的调光灯需先单独开灯并刷新，看到亮度后再调光。受设备量化影响，回读值允许相差一个百分点。原亮度未变且没有达到目标时仍视为未确认。设备没有确认时，先去 Home Assistant 查看实际状态，再决定是否发起新请求。
- 在房间资源末尾添加 `|preset.focus=专注>light.desk@70`，核对把台灯调至 70% 的单灯预设。添加 `|scene.read=阅读` 可以显示另行开放的远端场景。禁止选择门锁、安防、车库门、脚本或混合动作。

## 环境要求 {#requirements}

工作区主机和客户端均需 Aides 0.8.6 或更高版本，并支持第 2 版生态服务能力和 `widgetPresentation:1`。设备控制工具以 Home Assistant Core 2026.12.3 为审核基线。需要配置好的实例、合法账户及网络。组件不会代购托管和远程访问服务，服务商可能另行收费。请遵守实例限制，遇到限流先等待，历史数据过密时缩短时间范围。

## 权限 {#permissions}

独立 REST 令牌在服务端的权限可能**大于 Aides 的历史读取授权**。Aides 只核对并读取指定传感器和历史。请勿在对话中输入令牌。历史只用于原生展示，房间数据仅在明确选择并授权后供本地模型使用。禁止交给云端模型、建立索引、长期存储或后台执行。

### 仅在设备控制获准后使用

由工作区主机访问指定实例。即使 MCP 主地址设为只读，独立设备控制地址仍可写入。Aides 限定已选资源、审核过的工具和领域授权。控制灯具另需 `assist.light`，单灯预设还需 `assist.scene`。这些是 Aides 本地权限名。更改时须同时启用房间读取和灯光操作，预设需再单独启用。房间快照在本地筛选前可能含有其他开放实体，请尽量减少开放范围。

### 升级与移除

1.1.0 保留原有未标记房间、历史连接和关闭项。新映射需要支持相应房间检查的宿主。回退时移除新增映射及其别名，恢复原组件和原绑定。升级时复核授权。宿主不支持时保留原可用版本。更换实例、端口或租户后需重新授权。停用时移除领域绑定，在“账户”撤销连接并到 Home Assistant 撤销对应令牌，移除不用的语音别名和开放实体。卸载保留原实例、设备与 Recorder 数据库。

## 开发 {#development}

使用 Node.js 24.12 或更高版本。未发布的源码需用支持 `connectors/` 和 `widgetPresentation:1` 的本地工具版本，将 AIDES_COMPONENT_CLI 设为其中 cli/index.mts 的绝对路径。工作流仍使用[上一版工具](https://github.com/Aides-Project/components/tree/62a415fbe88026cf3556d43ffaf778fe7aac7020)。CLI 和 SDK 使用同一版本。按[英文开发步骤](README.md#development)在隔离环境中运行检查、测试和归档核验。仅 component/ 进入包。

用 test/fixtures/room.json 和 test/fixtures/mapped.json 预览房间页面与小组件，用 test/fixtures/history.json 预览历史页面。中英文均检查正常、空、失败和拒绝状态。使用合成设备运行 EcoN01、GroupX02a、GroupX02b 和 GroupHueReadback 宿主测试，严禁操控真实家电测试。

## 参与贡献 {#contributing}

请阅读[贡献指南](CONTRIBUTING.md)。协议变化需附合成样本，独立复核工具摘要、账户隔离和权限。

## 许可 {#license}

组件使用 [MIT 许可](LICENSE)。Home Assistant 是独立项目。
