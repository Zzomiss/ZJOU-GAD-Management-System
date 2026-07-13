/* ========================================
   js/wizard.js — Onboarding Wizard
   ======================================== */
(function() {
'use strict';

var ZH = window.ZH;
var wizardStep = 0;

var wizardSteps = [
  {
    title: '欢迎加入综合事务部！',
    content: '<p>综合事务部是学生组织的后勤保障核心。作为新人，你将在接下来的几周逐步掌握以下技能：</p><ul><li>🛒 <strong>物资采购</strong>——从需求对接到下单购买</li><li>📋 <strong>物资管理</strong>——入库登记、出库追踪、定期盘点</li><li>🧾 <strong>报销处理</strong>——发票收集、材料准备、汇总统计</li><li>🖨️ <strong>打印工作</strong>——奖状与横幅的排版打印</li></ul><p>本指引将带你快速了解每个环节的核心要点。准备好了吗？</p>'
  },
  {
    title: '第一周：熟悉部门与工具',
    content: '<p>入职第一周，你的核心任务是<strong>熟悉环境</strong>：</p><ul><li>✅ 通读本教程全部章节（你现在正在做的！）</li><li>✅ 加入部门工作群，认识部长和各位同事</li><li>✅ 获取共享文件夹访问权限，浏览历史文件了解工作痕迹</li><li>✅ 记录下常用联系人：指导老师、财务处、常用供应商</li><li>✅ 确认开票信息（抬头、税号）保存到手机备忘录</li></ul><p style="margin-top:16px">💡 <strong>小贴士：</strong>准备一个专属笔记本（纸质或电子），记录工作中遇到的每个问题和答案，这会是你最宝贵的个人知识库。</p>'
  },
  {
    title: '第二周：掌握购买与登记',
    content: '<p>第二周开始接触实际业务，重点掌握：</p><ul><li>✅ 跟随老成员完成一次完整的采购流程（需求→比价→下单）</li><li>✅ 学习填写《物资购买申请表》和《入库登记表》</li><li>✅ 了解常用供应商——每家擅长什么、价格如何、怎么结账</li><li>✅ 亲自做一次入库登记，确保每个字段都填对</li></ul><div class="callout warning" style="margin-top:16px"><strong>⚠️ 注意：</strong>第一次独立采购前，务必让部长或老成员审核你的购买申请。采购金额和发票信息是最容易出错的地方。</div>'
  },
  {
    title: '第三周：报销与打印入门',
    content: '<p>第三周学习报销处理和打印工作：</p><ul><li>✅ 整理一份完整报销材料（发票+明细+申请单+审批文件）</li><li>✅ 学习在报销汇总表中登记和追踪每笔报销</li><li>✅ 了解奖状模板的使用——选模板、填信息、校对、试打印</li><li>✅ 了解横幅的制作流程——确认需求、联系供应商、验收</li></ul><div class="callout success" style="margin-top:16px"><strong>✅ 技能检查点：</strong>三周后你应该能独立完成一笔小额采购+报销的全流程，并在指导下完成一次奖状或横幅打印。</div>'
  },
  {
    title: '持续成长：成为事务部骨干',
    content: '<p>熟练掌握基础工作后，你可以进一步深入：</p><ul><li>📊 学习报销汇总统计，掌握部门的整体支出情况</li><li>🔍 参与月度库存盘点，为采购计划提供数据支持</li><li>📁 优化文件管理——建立更高效的归档和检索方式</li><li>👥 指导下一批新人，编写你的经验笔记补充到教程中</li></ul><p style="margin-top:16px">🎉 <strong>恭喜你完成新人指引！</strong>回到教程首页，随时查阅各章节的详细说明。遇到问题先搜 FAQ，再问部长。</p>'
  }
];

function renderWizardDots() {
  var html = '';
  for (var i = 0; i < wizardSteps.length; i++) {
    var cls = '';
    if (i < wizardStep) cls = 'done';
    else if (i === wizardStep) cls = 'current';
    html += '<div class="wizard-dot ' + cls + '"></div>';
  }
  ZH.$('#wizardDots').innerHTML = html;
}

function renderWizardStep() {
  var step = wizardSteps[wizardStep];
  ZH.$('#wizardBody').innerHTML = '<h4>' + step.title + '</h4>' + step.content;
  ZH.$('#wizardStepLabel').textContent = (wizardStep + 1) + ' / ' + wizardSteps.length;
  ZH.$('#wizardPrev').style.visibility = wizardStep === 0 ? 'hidden' : 'visible';
  ZH.$('#wizardNext').textContent = wizardStep === wizardSteps.length - 1 ? '✅ 完成' : '下一步 →';
  renderWizardDots();
}

function openWizard() {
  wizardStep = 0;
  renderWizardStep();
  ZH.openOverlay('wizardOverlay');
}

function closeWizard() {
  ZH.closeOverlay('wizardOverlay');
}

ZH._initWizard = function() {
  ZH.$('#wizardNext').addEventListener('click', function() {
    if (wizardStep < wizardSteps.length - 1) { wizardStep++; renderWizardStep(); }
    else { closeWizard(); }
  });
  ZH.$('#wizardPrev').addEventListener('click', function() {
    if (wizardStep > 0) { wizardStep--; renderWizardStep(); }
  });
  ZH.$('#wizardClose').addEventListener('click', closeWizard);
  ZH.$('#wizardOverlay').addEventListener('click', function(e) {
    if (e.target === ZH.$('#wizardOverlay')) closeWizard();
  });
  ZH.$('#heroWizardBtn').addEventListener('click', openWizard);
};

})();
