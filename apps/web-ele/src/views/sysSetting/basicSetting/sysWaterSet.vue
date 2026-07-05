<script lang="ts" setup>
import { ElMessage } from "element-plus";
import { useVbenForm, z } from "#/adapter/form";
import { ref, h } from "vue";

// 图片上传相关
const logoUrl = ref<string>("");

// 模拟上传API
const uploadApi = async (file: File): Promise<{ url: string }> => {
  return new Promise((resolve, reject) => {
    // 文件验证
    const validTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",
    ];
    const isValidType = validTypes.includes(file.type);
    const isValidSize = file.size / 1024 / 1024 <= 2; // 2MB

    if (!isValidType) {
      reject(new Error("只支持 JPG、JPEG、PNG、GIF、WebP、SVG 格式的图片"));
      return;
    }
    if (!isValidSize) {
      reject(new Error("图片大小不能超过 2MB"));
      return;
    }

    // 模拟上传过程
    setTimeout(() => {
      const mockUrl = URL.createObjectURL(file);
      resolve({ url: mockUrl });
    }, 1000);
  });
};

const [Form] = useVbenForm({
  // 所有表单项共用，可单独在表单内覆盖
  commonConfig: {
    // 所有表单项
    componentProps: {
      class: "w-full",
    },
  },
  // 提交函数
  handleSubmit: onSubmit,
  // 水平布局，label和input在同一行
  scrollToFirstError: true,
  layout: "horizontal",
  schema: [
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入品牌名称",
      },
      defaultValue: "博雅",
      fieldName: "name",
      label: "品牌名称",
      rules: z
        .string()
        .min(2, "品牌名称至少2个字符")
        .max(20, "品牌名称最多20个字符"),
    },
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入商户标识",
      },
      defaultValue: "by",
      fieldName: "code",
      label: "商户标识",
      rules: z
        .string()
        .regex(/^[a-zA-Z0-9_-]+$/, "商户标识只能包含字母、数字、下划线和横线"),
    },
    {
      component: "InputNumber",
      componentProps: {
        placeholder: "请输入可用额度",
        min: 0,
        precision: 2,
        step: 100,
      },
      defaultValue: 0,
      fieldName: "balance",
      label: "可用额度",
      suffix: () => "元",
      rules: z.number().min(0, "可用额度不能小于0"),
    },
    {
      component: "InputNumber",
      componentProps: {
        placeholder: "请输入最低提现金额",
        min: 1,
        precision: 2,
      },
      defaultValue: 500,
      fieldName: "minWithdraw",
      label: "单笔最低提现金额",
      suffix: () => "元",
      rules: z.number().min(1, "最低提现金额必须大于0"),
    },
    {
      component: "InputNumber",
      componentProps: {
        placeholder: "请输入最高提现金额",
        min: 1,
        precision: 2,
      },
      defaultValue: 999999999,
      fieldName: "maxWithdraw",
      label: "单笔最高提现金额",
      suffix: () => "元",
      rules: z.number().min(1, "最高提现金额必须大于0"),
    },
    {
      component: "Input",
      componentProps: {
        placeholder:
          "http://szzero.livechatvalue.com/chat/chatClient/chatbox.jsp?companyID=866602&configID=",
        type: "textarea",
        rows: 3,
        showWordLimit: true,
        maxlength: 500,
      },
      defaultValue:
        "http://szzero.livechatvalue.com/chat/chatClient/chatbox.jsp?companyID=866602&configID=",
      fieldName: "urlService",
      label: "在线客服链接地址",
      rules: z.string().url("请输入正确的URL地址").optional(),
    },
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入代理平台链接地址",
        type: "textarea",
        rows: 2,
        showWordLimit: true,
        maxlength: 300,
      },
      defaultValue: "",
      fieldName: "urlAgentPc",
      label: "代理平台链接地址",
      rules: z.string().url("请输入正确的URL地址").optional().or(z.literal("")),
    },
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入代理推广地址",
        type: "textarea",
        rows: 2,
        showWordLimit: true,
        maxlength: 300,
      },
      defaultValue: "",
      fieldName: "urlAgentRegister",
      label: "代理推广地址",
      rules: z.string().url("请输入正确的URL地址").optional().or(z.literal("")),
    },
    {
      component: "Input",
      componentProps: {
        placeholder: "请输入手机APP下载地址",
        type: "textarea",
        rows: 2,
        showWordLimit: true,
        maxlength: 300,
      },
      defaultValue: "",
      fieldName: "urlMobile",
      label: "手机APP下载地址",
      rules: z.string().url("请输入正确的URL地址").optional().or(z.literal("")),
    },
    {
      fieldName: "mobileLogo",
      label: "手机端LOGO",
      component: "Input",
      componentProps: {
        placeholder: "请输入LOGO文件路径或URL",
      },
      defaultValue: "",
      rules: z.string().optional(),
      renderComponentContent: () => {
        return {
          suffix: () => [
            // 上传按钮
            h(
              "label",
              {
                for: "logo-upload",
                class: "upload-btn ml-2",
                style: {
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: "4px 8px",
                  border: "1px solid #d1d5db",
                  borderRadius: "4px",
                  background: "#fff",
                  color: "#374151",
                  fontSize: "12px",
                  cursor: "pointer",
                  transition: "all 0.2s",
                  whiteSpace: "nowrap",
                  height: "24px",
                },
              },
              "上传"
            ),
            // 隐藏的文件输入
            h("input", {
              type: "file",
              id: "logo-upload",
              accept: ".jpg,.jpeg,.png,.gif,.webp,.svg,image/*",
              style: {
                position: "absolute",
                width: "1px",
                height: "1px",
                opacity: 0,
                overflow: "hidden",
              },
              onChange: handleFileUpload,
            }),
            // 图片预览
            logoUrl.value
              ? h(
                  "div",
                  {
                    class: "logo-preview ml-2",
                    style: {
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "2px 6px",
                      background: "#f0f9ff",
                      border: "1px solid #bfdbfe",
                      borderRadius: "4px",
                      fontSize: "12px",
                    },
                  },
                  [
                    h("img", {
                      src: logoUrl.value,
                      alt: "LOGO预览",
                      style: {
                        width: "16px",
                        height: "16px",
                        borderRadius: "2px",
                        objectFit: "contain",
                      },
                    }),
                    h("span", { style: { color: "#16a34a" } }, "已上传"),
                    h(
                      "button",
                      {
                        onClick: removeLogo,
                        style: {
                          padding: "1px 4px",
                          border: "1px solid #fca5a5",
                          borderRadius: "2px",
                          background: "#fef2f2",
                          color: "#dc2626",
                          fontSize: "10px",
                          cursor: "pointer",
                        },
                      },
                      "移除"
                    ),
                  ]
                )
              : null,
          ],
        };
      },
    },
    {
      component: "InputNumber",
      componentProps: {
        placeholder: "请输入分钟数",
        min: 0,
        max: 1440,
      },
      defaultValue: 0,
      fieldName: "registerTimeInterval",
      label: "同一IP重复注册",
      suffix: () => "分钟",
      help: "设定时间内，同一IP将无法进行多次注册，0或空表示不限制",
      rules: z
        .number()
        .min(0, "时间间隔不能小于0")
        .max(1440, "时间间隔不能超过1440分钟"),
    },
    {
      component: "RadioGroup",
      componentProps: {
        options: [
          {
            label: "否",
            value: false,
          },
          {
            label: "是",
            value: true,
          },
        ],
      },
      defaultValue: true,
      fieldName: "switchRegister",
      label: "是否开放注册",
      help: "如果不开放注册，会员只能通过代理链接注册的方式注册",
      rules: z.boolean(),
    },
    {
      component: "RadioGroup",
      componentProps: {
        options: [
          {
            label: "否",
            value: false,
          },
          {
            label: "是",
            value: true,
          },
        ],
      },
      defaultValue: false,
      fieldName: "isClose",
      label: "暂时关闭网站",
      rules: z.boolean(),
    },
  ],
  wrapperClass: "grid-cols-1",
});

// 处理文件上传
const handleFileUpload = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];

  if (!file) return;

  try {
    const result = await uploadApi(file);
    logoUrl.value = result.url;
    ElMessage.success("LOGO上传成功");
  } catch (error: any) {
    ElMessage.error(error.message || "LOGO上传失败");
  }

  // 清空input，允许重复选择同一文件
  target.value = "";
};

// 移除图片
const removeLogo = () => {
  logoUrl.value = "";
  ElMessage.success("LOGO已移除");
};

function onSubmit(values: Record<string, any>) {
  // 业务逻辑验证
  if (values.minWithdraw >= values.maxWithdraw) {
    ElMessage.warning("最低提现金额不能大于等于最高提现金额");
    return;
  }

  // 如果有上传的图片，将URL添加到表单数据中
  if (logoUrl.value) {
    values.mobileLogo = logoUrl.value;
  }

  // 这里应该调用实际的API
  console.log("提交的数据:", values);

  // 模拟API调用
  setTimeout(() => {
    ElMessage.success("保存成功");
  }, 1000);
}
</script>

<template>
  <div class="p-4">
    <div class="bg-white rounded-lg shadow-sm">
      <div class="p-6">
        <Form />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
:deep(.vben-form) {
  .el-form-item {
    margin-bottom: 24px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  .el-form-item__label {
    width: 160px !important;
    font-weight: 500;
    color: #374151;
    text-align: right;
    padding-right: 12px;
  }

  .el-form-item__content {
    max-width: 500px;
    flex: 1;
  }

  .el-input,
  .el-input-number,
  .el-textarea {
    width: 100%;
  }

  .el-input-number {
    .el-input__inner {
      text-align: left;
    }
  }

  .el-textarea {
    .el-textarea__inner {
      resize: vertical;
      min-height: 80px;
    }
  }

  .el-radio-group {
    .el-radio {
      margin-right: 24px;

      .el-radio__label {
        font-size: 14px;
      }
    }
  }

  // 表单项帮助文本
  .el-form-item__help {
    color: #909399;
    font-size: 12px;
    line-height: 1.4;
    margin-top: 4px;
  }

  // 表单按钮样式
  .el-form-item:last-child {
    margin-top: 32px;
    padding-top: 24px;
    border-top: 1px solid #f0f2f5;

    .el-form-item__content {
      justify-content: center;
    }

    .el-button {
      min-width: 100px;
      height: 40px;
      margin: 0 8px;

      &.el-button--primary {
        background-color: #409eff;
        border-color: #409eff;

        &:hover {
          background-color: #66b1ff;
          border-color: #66b1ff;
        }
      }

      &.el-button--default {
        &:hover {
          color: #409eff;
          border-color: #c6e2ff;
          background-color: #ecf5ff;
        }
      }
    }
  }
}

// 响应式设计
@media (max-width: 768px) {
  :deep(.vben-form) {
    .el-form-item__label {
      width: 120px !important;
      font-size: 13px;
    }

    .el-form-item__content {
      max-width: none;
    }
  }
}
</style>
