<script lang="ts" setup>
import { ref, onMounted, computed } from "vue";
import { useI18n } from "@vben/locales";
import {
  ElMessage,
  ElCard,
  ElForm,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElRadioGroup,
  ElRadio,
  ElButton,
  ElUpload,
  type FormInstance,
  type FormRules,
} from "element-plus";
import {
  getBasicSettingApi,
  updateBasicSettingApi,
  uploadImageApi,
  type BasicSettingApi,
} from "#/api/core/basic-setting";

const { t } = useI18n();

// 表单引用
const formRef = ref<FormInstance>();
const loading = ref(false);
const submitLoading = ref(false);

// 表单数据
const formData = ref({
  code: "", // 应用代码
  name: "", // 应用名称
  register_time_interval: 0, // 同一IP重复注册次数
  switch_register: 0, // 是否开放注册 (0=否, 1=是)
  is_close: 0, // 是否关站 (0=否, 1=是)
  close_reason: "", // 关站提示语
  service_url: "", // 客服链接
  web_url: "", // 网站主域名
  tg_url: "", // Telegram地址
  mobile_url: "", // APP下载地址
  min_withdraw: "", // 默认单笔最小提现金额
  max_withdraw: "", // 默认单笔最大提现金额
  game_free_play: "", // 游戏试玩地址
  mobile_logo: "", // 手机logo地址
  default_agent_id: "", // 默认代理ID
  default_agent_name: "", // 默认代理名称
  balance: "", // 默认额度
  balance_reset: "", // 可用额度
});

// 表单验证规则
const rules = computed<FormRules>(() => ({
  name: [
    {
      required: true,
      message: t("basicSetting.validation.brandNameRequired"),
      trigger: "blur",
    },
    {
      min: 2,
      max: 20,
      message: t("basicSetting.validation.brandNameLength"),
      trigger: "blur",
    },
  ],
  code: [
    {
      required: true,
      message: t("basicSetting.validation.merchantCodeRequired"),
      trigger: "blur",
    },
    {
      pattern: /^[a-zA-Z0-9_-]+$/,
      message: t("basicSetting.validation.merchantCodePattern"),
      trigger: "blur",
    },
  ],
  min_withdraw: [
    {
      required: true,
      message: t("basicSetting.validation.minWithdrawRequired"),
      trigger: "blur",
    },
  ],
  max_withdraw: [
    {
      required: true,
      message: t("basicSetting.validation.maxWithdrawRequired"),
      trigger: "blur",
    },
  ],
  register_time_interval: [
    {
      type: "number",
      min: 0,
      max: 1440,
      message: t("basicSetting.validation.ipRegisterRange"),
      trigger: "blur",
    },
  ],
}));

// 获取基本设置数据
async function fetchBasicSetting() {
  loading.value = true;
  try {
    console.log("开始获取基本设置...");
    const response: BasicSettingApi.BasicSettingItem =
      await getBasicSettingApi();
    console.log("获取基本设置原始响应:", response);

    if (response && typeof response === "object") {
      console.log("处理后的设置数据:", response);

      // 直接使用API返回的字段名
      formData.value = {
        code: String(response.code || ""),
        name: response.name || "",
        register_time_interval: response.register_time_interval || 0,
        switch_register: response.switch_register === true ? 1 : 0,
        is_close: response.is_close === true ? 1 : 0,
        close_reason: response.close_reason || "",
        service_url: response.url_service || "",
        web_url: response.web_url || "",
        tg_url: response.url_tg || "",
        mobile_url: response.url_mobile || "",
        min_withdraw: response.min_withdraw || "",
        max_withdraw: response.max_withdraw || "",
        game_free_play: response.game_free_play || "",
        mobile_logo: response.mobile_logo || "",
        default_agent_id: response.default_agent_id || "",
        default_agent_name: response.default_agent_name || "",
        balance: response.balance || "",
        balance_reset: response.balance_reset || "",
      };

      console.log("填充后的表单数据:", formData.value);
    } else {
      console.warn("API响应格式不正确或无数据:", response);
      ElMessage.warning(t("basicSetting.message.notFound"));
    }
  } catch (error) {
    console.error("获取基本设置失败:", error);
    ElMessage.error(t("basicSetting.message.fetchFailed"));
  } finally {
    loading.value = false;
  }
}

// 文件上传处理
const handleLogoUpload = async (file: File) => {
  // 文件类型验证
  const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/svg+xml"];
  if (!validTypes.includes(file.type)) {
    ElMessage.error(t("basicSetting.message.imageTypeError"));
    return false;
  }

  try {
    const loadingMessage = ElMessage.info(t("basicSetting.message.uploading"));

    const response: { image: string } = await uploadImageApi(file);
    console.log("图片上传响应:", response);

    loadingMessage.close();

    if (response && response.image) {
      formData.value.mobile_logo = response.image;
      ElMessage.success(t("basicSetting.message.uploadSuccess"));
    } else {
      ElMessage.error(t("basicSetting.message.uploadFailed"));
    }
  } catch (error: any) {
    console.error("图片上传失败:", error);
    ElMessage.error(error.message || t("basicSetting.message.uploadFailed"));
  }

  return false; // 阻止自动上传
};

// 图片加载错误处理
const handleImageError = (event: Event) => {
  const img = event.target as HTMLImageElement;
  img.style.display = "none";
  // 显示破图占位符
  const placeholder = img.parentElement?.querySelector(
    ".broken-image-placeholder"
  );
  if (placeholder) {
    (placeholder as HTMLElement).style.display = "flex";
  } else {
    // 创建破图占位符
    const brokenPlaceholder = document.createElement("div");
    brokenPlaceholder.className = "broken-image-placeholder";
    brokenPlaceholder.innerHTML = "🖼️";
    img.parentElement?.appendChild(brokenPlaceholder);
  }
};

// 提交表单
async function handleSubmit() {
  if (!formRef.value) return;

  try {
    await formRef.value.validate();

    // 业务逻辑验证
    const minWithdraw = parseFloat(formData.value.min_withdraw) || 0;
    const maxWithdraw = parseFloat(formData.value.max_withdraw) || 0;

    if (minWithdraw >= maxWithdraw) {
      ElMessage.warning(t("basicSetting.validation.withdrawAmountError"));
      return;
    }

    submitLoading.value = true;

    // 准备提交数据，将数字转换为布尔值，并使用正确的字段名
    const submitData = {
      code: formData.value.code,
      name: formData.value.name,
      register_time_interval: formData.value.register_time_interval,
      switch_register: formData.value.switch_register === 1,
      is_close: formData.value.is_close === 1,
      close_reason: formData.value.close_reason,
      url_service: formData.value.service_url,
      web_url: formData.value.web_url,
      url_tg: formData.value.tg_url,
      url_mobile: formData.value.mobile_url,
      min_withdraw: formData.value.min_withdraw,
      max_withdraw: formData.value.max_withdraw,
      game_free_play: formData.value.game_free_play,
      mobile_logo: formData.value.mobile_logo,
      default_agent_id: formData.value.default_agent_id,
      default_agent_name: formData.value.default_agent_name,
      balance: formData.value.balance,
      balance_reset: formData.value.balance_reset,
    };

    const response = await updateBasicSettingApi(submitData as any);
    console.log("更新基本设置响应:", response);

    ElMessage.success(t("basicSetting.message.saveSuccess"));
  } catch (error: any) {
    console.error("保存失败:", error);
    ElMessage.error(error.message || t("basicSetting.message.saveFailed"));
  } finally {
    submitLoading.value = false;
  }
}

// 重置表单
function handleReset() {
  if (formRef.value) {
    formRef.value.resetFields();
  }
  fetchBasicSetting(); // 重新获取数据
}

// 页面加载时获取数据
onMounted(() => {
  fetchBasicSetting();
});
</script>

<template>
  <div class="p-4">
    <ElCard shadow="never" v-loading="loading">
      <ElForm
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-width="140px"
        class="basic-setting-form"
      >
        <!-- 第一行：品牌名称和商户标识 -->
        <div class="form-row">
          <ElFormItem
            :label="t('basicSetting.form.brandName') + ':'"
            prop="name"
            class="form-item-half"
          >
            <ElInput
              v-model="formData.name"
              :placeholder="t('basicSetting.form.brandNamePlaceholder')"
              disabled
              clearable
            />
          </ElFormItem>
          <ElFormItem
            :label="t('basicSetting.form.merchantCode') + ':'"
            prop="code"
            class="form-item-half"
          >
            <ElInput
              v-model="formData.code"
              :placeholder="t('basicSetting.form.merchantCodePlaceholder')"
              disabled
              clearable
            />
          </ElFormItem>
        </div>

        <!-- 可用额度 -->
        <ElFormItem
          :label="t('basicSetting.form.availableBalance') + ':'"
          class="form-item-full balance-field"
        >
          <ElInput
            v-model="formData.balance_reset"
            :placeholder="t('basicSetting.form.availableBalancePlaceholder')"
            disabled
            readonly
          />
        </ElFormItem>

        <!-- 第二行：提现金额设置 -->
        <div class="form-row">
          <ElFormItem
            :label="t('basicSetting.form.minWithdraw') + ':'"
            prop="min_withdraw"
            class="form-item-half"
          >
            <ElInput
              v-model="formData.min_withdraw"
              :placeholder="t('basicSetting.form.minWithdrawPlaceholder')"
            />
          </ElFormItem>
          <ElFormItem
            :label="t('basicSetting.form.maxWithdraw') + ':'"
            prop="max_withdraw"
            class="form-item-half"
          >
            <ElInput
              v-model="formData.max_withdraw"
              :placeholder="t('basicSetting.form.maxWithdrawPlaceholder')"
            />
          </ElFormItem>
        </div>


        <!-- 网站主域名 -->
        <ElFormItem
          :label="'网站主域名:'"
          class="form-item-full"
        >
          <ElInput
            v-model="formData.web_url"
            :placeholder="'请输入网站主域名'"
            clearable
          />
        </ElFormItem>

        <!-- 在线客服链接地址 -->
        <ElFormItem
          :label="t('basicSetting.form.serviceUrl') + ':'"
          class="form-item-full"
        >
          <ElInput
            v-model="formData.service_url"
            :placeholder="t('basicSetting.form.serviceUrlPlaceholder')"
            clearable
          />
        </ElFormItem>

        <!-- 代理平台链接地址 -->
        <ElFormItem
          :label="'telegram地址:'"
          class="form-item-full"
        >
          <ElInput
            v-model="formData.tg_url"
            :placeholder="'请输入Telegram地址'"
            clearable
          />
        </ElFormItem>

        <!-- 手机APP下载地址 -->
        <ElFormItem
          :label="t('basicSetting.form.mobileUrl') + ':'"
          class="form-item-full"
        >
          <ElInput
            v-model="formData.mobile_url"
            :placeholder="t('basicSetting.form.mobileUrlPlaceholder')"
            clearable
          />
        </ElFormItem>

        <!-- 手机端LOGO -->
        <ElFormItem
          :label="t('basicSetting.form.mobileLogo') + ':'"
          class="form-item-full"
        >
          <div class="logo-upload-container">
            <ElUpload
              :before-upload="handleLogoUpload"
              :show-file-list="false"
              accept="image/*"
              class="logo-uploader"
            >
              <div class="upload-area">
                <img
                  v-if="formData.mobile_logo"
                  :src="formData.mobile_logo"
                  :alt="t('basicSetting.form.mobileLogo')"
                  class="logo-preview"
                  @error="handleImageError"
                />
                <div v-else class="upload-placeholder">
                  <span class="upload-icon">+</span>
                </div>
              </div>
            </ElUpload>
            <div class="upload-tip">
              {{ t("basicSetting.form.logoUploadTip") }}
            </div>
          </div>
        </ElFormItem>

        <!-- 同一IP重复注册 -->
        <ElFormItem
          :label="t('basicSetting.form.ipRegister') + ':'"
          prop="register_time_interval"
          class="form-item-full"
        >
          <div class="ip-register-container">
            <ElInputNumber
              v-model="formData.register_time_interval"
              :min="0"
              :max="1440"
              :placeholder="t('basicSetting.form.ipRegisterPlaceholder')"
              class="ip-input"
            />
            <span class="ip-unit">{{
              t("basicSetting.form.ipRegisterUnit")
            }}</span>
            <span class="ip-help">{{
              t("basicSetting.form.ipRegisterHelp")
            }}</span>
          </div>
        </ElFormItem>

        <!-- 是否开放注册 -->
        <ElFormItem
          :label="t('basicSetting.form.switchRegister') + ':'"
          class="form-item-full"
        >
          <div class="radio-container">
            <ElRadioGroup v-model="formData.switch_register">
              <ElRadio :label="0">{{ t("basicSetting.form.no") }}</ElRadio>
              <ElRadio :label="1">{{ t("basicSetting.form.yes") }}</ElRadio>
            </ElRadioGroup>
            <span class="radio-help">{{
              t("basicSetting.form.switchRegisterHelp")
            }}</span>
          </div>
        </ElFormItem>

        <!-- 暂时关闭网站 -->
        <ElFormItem
          :label="t('basicSetting.form.isClose') + ':'"
          class="form-item-full"
        >
          <ElRadioGroup v-model="formData.is_close">
            <ElRadio :label="0">{{ t("basicSetting.form.no") }}</ElRadio>
            <ElRadio :label="1">{{ t("basicSetting.form.yes") }}</ElRadio>
          </ElRadioGroup>
        </ElFormItem>

        <!-- 操作按钮 -->
        <ElFormItem class="form-actions">
          <ElButton
            type="primary"
            :loading="submitLoading"
            @click="handleSubmit"
          >
            {{ t("basicSetting.actions.save") }}
          </ElButton>
          <ElButton @click="handleReset">{{
            t("basicSetting.actions.cancel")
          }}</ElButton>
        </ElFormItem>
      </ElForm>
    </ElCard>
  </div>
</template>

<style scoped lang="scss">
.basic-setting-form {
  max-width: 1000px;

  .form-row {
    display: flex;
    gap: 40px;
    margin-bottom: 0;

    .form-item-half {
      flex: 1;
      margin-bottom: 24px;
    }
  }

  .form-item-full {
    width: 100%;
    margin-bottom: 24px;
  }

  .balance-field {
    :deep(.el-input) {
      .el-input__wrapper {
        height: 32px;
        min-height: 32px;
      }

      .el-input__inner {
        height: 30px;
        line-height: 30px;
      }
    }
  }

  .balance-info {
    display: flex;
    align-items: center;
    padding: 12px 16px;
    background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    min-height: 40px;
    position: relative;
    overflow: hidden;

    &::before {
      content: "";
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 4px;
      background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%);
    }

    .balance-text {
      font-size: 16px;
      font-weight: 600;
      color: #1e293b;
      margin-left: 8px;
      letter-spacing: 0.5px;

      &::after {
        content: "元";
        margin-left: 4px;
        font-size: 14px;
        color: #64748b;
        font-weight: 400;
      }
    }
  }

  .logo-upload-container {
    display: flex;
    align-items: center;
    gap: 16px;

    .logo-uploader {
      .upload-area {
        width: 100px;
        height: 60px;
        border: 2px dashed #dcdfe6;
        border-radius: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: border-color 0.3s;
        background-color: #fafafa;
        position: relative;
        overflow: hidden;

        &:hover {
          border-color: #409eff;
        }

        .logo-preview {
          width: 100%;
          height: 100%;
          object-fit: cover;
          border-radius: 4px;
        }

        .upload-placeholder {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;

          .upload-icon {
            font-size: 24px;
            color: #8c939d;
            font-weight: 300;
            line-height: 1;
          }
        }

        .broken-image-placeholder {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          background-color: #f5f7fa;
          font-size: 24px;
          color: #909399;
        }
      }
    }

    .upload-tip {
      font-size: 12px;
      color: #909399;
      line-height: 1.4;
    }
  }

  .ip-register-container {
    display: flex;
    align-items: center;
    gap: 12px;

    .ip-input {
      width: 120px;
    }

    .ip-unit {
      font-size: 14px;
      color: #606266;
    }

    .ip-help {
      font-size: 12px;
      color: #909399;
      line-height: 1.4;
    }
  }

  .radio-container {
    display: flex;
    align-items: center;
    gap: 20px;

    .radio-help {
      font-size: 12px;
      color: #909399;
      line-height: 1.4;
    }
  }

  .form-actions {
    margin-top: 40px;
    padding-top: 24px;
    border-top: 1px solid #f0f2f5;

    :deep(.el-form-item__content) {
      justify-content: center;
    }

    .el-button {
      min-width: 100px;
      height: 40px;
      margin: 0 8px;

      &.el-button--primary {
        background: linear-gradient(135deg, #409eff 0%, #3a8ee6 100%);
        border: none;

        &:hover {
          background: linear-gradient(135deg, #66b1ff 0%, #409eff 100%);
        }
      }
    }
  }
}

:deep(.el-form-item__label) {
  font-weight: 500;
  color: #374151;
  text-align: right;
  padding-right: 12px;
}

:deep(.el-input),
:deep(.el-input-number),
:deep(.el-textarea) {
  .el-input__wrapper,
  .el-textarea__inner {
    border-radius: 6px;
  }
}

:deep(.el-radio-group) {
  .el-radio {
    margin-right: 24px;

    .el-radio__label {
      font-size: 14px;
    }
  }
}

// 响应式设计
@media (max-width: 768px) {
  .basic-setting-form {
    .form-row {
      flex-direction: column;
      gap: 0;
    }

    .logo-upload-container {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .ip-register-container {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    .radio-container {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
  }

  :deep(.el-form-item__label) {
    width: 120px !important;
    font-size: 13px;
  }
}
</style>
